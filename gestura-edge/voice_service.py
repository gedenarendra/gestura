"""
Local Voice Recognition Service (Vosk + sounddevice + TTS).
Seluruh pemrosesan audio berlangsung lokal di RAM tanpa dikirim ke cloud atau disimpan (UU PDP).
"""

import json
import os
import queue
import re
import threading
import urllib.request
import zipfile
from typing import Optional

VOSK_MODEL_URL = "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip"


def parse_voice_intent(transcript: str) -> Optional[dict]:
    """Memetakan transkrip perintah suara terbatas (Bahasa Inggris) ke aksi JSON internal."""
    text = (transcript or "").strip().lower()
    if not text:
        return None

    # 1. Kembali / Home
    if any(k in text for k in ("go back", "back", "main menu", "home", "return", "kembali")):
        return {"action": "go_back", "transcript": text}

    # 2. Darurat
    if "emergency" in text or "help me" in text:
        return {"action": "emergency", "transcript": text}

    # 3. Mode Tidur
    if "sleep mode" in text or "good night" in text:
        return {"action": "sleep_mode", "transcript": text}

    # 4. Kontrol AC (angka suhu)
    ac_match = re.search(r"(?:set\s+ac\s+to|ac\s+to|ac|temperature)\s+(\d{2})", text)
    if ac_match:
        temp = max(16, min(30, int(ac_match.group(1))))
        return {"action": "set_ac", "value": temp, "transcript": text}

    # 5. Kontrol Lampu
    if "turn off" in text and "light" in text or "lights off" in text:
        return {"action": "lights_off", "transcript": text}
    if "turn on" in text and "light" in text or "lights on" in text:
        return {"action": "lights_on", "transcript": text}

    # 6. Kontrol Tirai
    if "open" in text and "curtain" in text:
        return {"action": "curtains_open", "transcript": text}
    if "close" in text and "curtain" in text:
        return {"action": "curtains_close", "transcript": text}

    # 7. Kontrol Touchless & Sound
    if any(k in text for k in ("disable gesture", "turn off gesture", "gesture off")):
        return {"action": "set_touchless", "value": False, "transcript": text}
    if any(k in text for k in ("enable gesture", "turn on gesture", "gesture on")):
        return {"action": "set_touchless", "value": True, "transcript": text}
    if any(k in text for k in ("mute mic", "sound off", "turn off sound")):
        return {"action": "set_sound", "value": False, "transcript": text}

    # 8. Navigasi Semua Layar
    if "room service" in text or "order food" in text or "dining" in text or "housekeeping" in text:
        return {"action": "open_screen", "screen": "room", "transcript": text}
    if "spa" in text or "massage" in text:
        return {"action": "open_screen", "screen": "spa-booking", "transcript": text}
    if "climate" in text or "air conditioner" in text or "temperature" in text:
        return {"action": "open_screen", "screen": "climate", "transcript": text}
    if "lighting" in text or "lights" in text:
        return {"action": "open_screen", "screen": "lighting", "transcript": text}
    if "curtain" in text:
        return {"action": "open_screen", "screen": "curtains", "transcript": text}
    if "privacy" in text or "settings" in text or "accessibility" in text:
        return {"action": "open_screen", "screen": "privacy", "transcript": text}
    if "receptionist" in text or "front desk" in text:
        return {"action": "open_screen", "screen": "receptionist", "transcript": text}

    return None


class VoiceService:
    def __init__(self, vosk_model_path: str = "./models/vosk-model-small-en-us-0.15"):
        self.vosk_model_path = vosk_model_path
        self._queue: queue.Queue = queue.Queue(maxsize=64)
        self._lock = threading.Lock()
        self._stream = None
        self._recognizer = None
        self._tts = None
        self._last_partial_action = None

        try:
            import pyttsx3  # type: ignore

            self._tts = pyttsx3.init()
        except Exception:
            self._tts = None

        self._init_vosk_mic()

    def _init_vosk_mic(self):
        try:
            import sounddevice as sd  # type: ignore
            from vosk import KaldiRecognizer, Model, SetLogLevel  # type: ignore

            SetLogLevel(-1)

            model_dir = os.path.abspath(self.vosk_model_path)
            parent_dir = os.path.dirname(model_dir)
            os.makedirs(parent_dir, exist_ok=True)

            if not os.path.exists(model_dir):
                zip_path = os.path.join(parent_dir, "vosk-model-small-en-us-0.15.zip")
                print("[VoiceService] Mengunduh model suara lokal Vosk (~40 MB)...")
                urllib.request.urlretrieve(VOSK_MODEL_URL, zip_path)
                with zipfile.ZipFile(zip_path, "r") as zf:
                    zf.extractall(parent_dir)
                if os.path.exists(zip_path):
                    os.remove(zip_path)

            model = Model(model_dir)
            self._recognizer = KaldiRecognizer(model, 16000)

            def audio_callback(indata, _frames, _time, status):
                if status:
                    pass
                try:
                    self._queue.put_nowait(bytes(indata))
                except queue.Full:
                    pass

            self._stream = sd.RawInputStream(
                samplerate=16000,
                blocksize=4000,
                dtype="int16",
                channels=1,
                callback=audio_callback,
            )
            self._stream.start()
            self._active = True
            print("[VoiceService] Mikrofon & Vosk lokal aktif (tanpa simpan audio).")
        except Exception as exc:
            self._active = False
            print(f"[VoiceService] Mikrofon/Vosk lokal tidak aktif ({exc}).")

    def set_active(self, active: bool):
        with self._lock:
            if not self._stream:
                return
            if not active and getattr(self, "_active", True):
                try:
                    self._stream.stop()
                except Exception:
                    pass
                self.drain_queue()
                self._active = False
                print("[VoiceService] Mikrofon dimatikan (Sound OFF).")
            elif active and not getattr(self, "_active", False):
                try:
                    self.drain_queue()
                    self._stream.start()
                    self._active = True
                    print("[VoiceService] Mikrofon diaktifkan kembali (Sound ON).")
                except Exception:
                    pass

    def poll_intent(self) -> Optional[dict]:
        """Membaca buffer audio di RAM dan mengembalikan intent jika perintah terdeteksi."""
        with self._lock:
            if not self._recognizer or not self._stream or not getattr(self, "_active", False):
                return None

            detected_intent = None
            while not self._queue.empty():
                data = self._queue.get_nowait()
                if self._recognizer.AcceptWaveform(data):
                    res = json.loads(self._recognizer.Result())
                    text = res.get("text", "")
                    if text:
                        print(f"[VoiceService] Terdengar: '{text}'")
                    intent = parse_voice_intent(text)
                    if intent and intent.get("action") != self._last_partial_action:
                        detected_intent = intent
                    self._last_partial_action = None
                else:
                    partial = json.loads(self._recognizer.PartialResult()).get("partial", "")
                    intent = parse_voice_intent(partial)
                    if intent and intent.get("action") != self._last_partial_action:
                        print(f"[VoiceService] Perintah cepat terdeteksi: '{partial}'")
                        self._last_partial_action = intent.get("action")
                        detected_intent = intent

            return detected_intent

    def drain_queue(self):
        while not self._queue.empty():
            try:
                self._queue.get_nowait()
            except queue.Empty:
                break

    def speak(self, text: str):
        if self._tts:
            try:
                self._tts.say(text)
                self._tts.runAndWait()
            except Exception:
                pass

    def close(self):
        if self._stream:
            try:
                self._stream.stop()
                self._stream.close()
            except Exception:
                pass
