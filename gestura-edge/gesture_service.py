"""
Gesture Tracking Service (MediaPipe Hand Landmarker + VL53L5CX ToF).
Fokus khusus pada pose menunjuk jari telunjuk (index finger pointing),
dilengkapi pemetaan area tengah kamera dan EMA smoothing + deadzone agar dwell-click stabil.
Seluruh frame diproses di RAM secara lokal dan langsung dibuang (UU PDP).
"""

import math
import os
import threading
import time
import urllib.request

HAND_LANDMARKER_URL = (
    "https://storage.googleapis.com/mediapipe-models/hand_landmarker/"
    "hand_landmarker/float16/1/hand_landmarker.task"
)

# Pemetaan area tengah frame kamera (15%..85%) ke layar penuh (0..1)
FRAME_MARGIN_X = 0.15
FRAME_MARGIN_Y = 0.15
EMA_ALPHA = 0.35
DEADZONE = 0.008


def _dist(a, b) -> float:
    return math.hypot(a.x - b.x, a.y - b.y)


def _is_index_pointing(landmarks) -> bool:
    """
    True jika jari telunjuk (8) lebih menjulur dari pangkalnya (5) dan lebih panjang
    dari jari tengah (12) (membedakan pose menunjuk dari telapak terbuka maupun kepalan).
    """
    wrist = landmarks[0]
    d_index_tip = _dist(wrist, landmarks[8])
    d_index_mcp = _dist(wrist, landmarks[5])
    d_middle_tip = _dist(wrist, landmarks[12])

    return d_index_tip > d_index_mcp * 1.15 and d_index_tip > d_middle_tip * 1.05


def _map_active_zone(val: float, margin: float) -> float:
    span = max(0.1, 1.0 - 2.0 * margin)
    normalized = (val - margin) / span
    return max(0.0, min(1.0, normalized))


class GestureService:
    def __init__(self, simulation_mode: bool = True):
        self.simulation_mode = simulation_mode
        self.sensor_mode = "simulated"
        self._lock = threading.Lock()
        self._cap = None
        self._tof = None
        self._hands = None
        self._landmarker = None
        self._mp = None
        self._smooth_x = 0.5
        self._smooth_y = 0.5
        self._has_prev = False

        pref = os.getenv("GESTURE_SENSOR", "auto").lower()
        if not self.simulation_mode and pref in ("auto", "tof"):
            if self._init_tof_sensor():
                return

        try:
            import cv2  # type: ignore
            import mediapipe as mp  # type: ignore

            self._cv2 = cv2
            self._mp = mp

            if hasattr(mp, "solutions") and hasattr(mp.solutions, "hands"):
                self._hands = mp.solutions.hands.Hands(
                    max_num_hands=1,
                    min_detection_confidence=0.65,
                    min_tracking_confidence=0.6,
                )
            else:
                from mediapipe.tasks import python as mp_python  # type: ignore
                from mediapipe.tasks.python import vision  # type: ignore

                model_dir = os.path.join(os.path.dirname(__file__), "models")
                os.makedirs(model_dir, exist_ok=True)
                model_path = os.path.join(model_dir, "hand_landmarker.task")

                if not os.path.exists(model_path):
                    print("[GestureService] Mengunduh model hand_landmarker.task...")
                    urllib.request.urlretrieve(HAND_LANDMARKER_URL, model_path)

                base_options = mp_python.BaseOptions(model_asset_path=model_path)
                options = vision.HandLandmarkerOptions(
                    base_options=base_options,
                    num_hands=1,
                    min_hand_detection_confidence=0.6,
                    min_hand_presence_confidence=0.6,
                    min_tracking_confidence=0.6,
                )
                self._landmarker = vision.HandLandmarker.create_from_options(options)

            self._open_camera()
        except Exception as exc:
            print(f"[GestureService] MediaPipe/OpenCV tidak aktif ({exc}).")

    def _init_tof_sensor(self) -> bool:
        try:
            import vl53l5cx_ctypes as vl53l5cx  # type: ignore

            tof = vl53l5cx.VL53L5CX()
            if not tof.is_alive():
                return False
            tof.init()
            tof.set_resolution(vl53l5cx.RESOLUTION_8X8)
            tof.set_ranging_frequency_hz(15)
            tof.start_ranging()
            self._tof = tof
            self.sensor_mode = "tof_vl53l5cx"
            print("[GestureService] Sensor ToF VL53L5CX 8x8 aktif.")
            return True
        except Exception as exc:
            print(f"[GestureService] ToF VL53L5CX tidak terdeteksi ({exc}), fallback ke MediaPipe.")
            return False

    def _open_camera(self):
        if self._cap is not None or (not self._hands and not self._landmarker):
            return
        cap = self._cv2.VideoCapture(0)
        if not cap.isOpened():
            self.sensor_mode = "simulated"
            print("[GestureService] Webcam tidak terdeteksi; mode siaga tanpa kamera.")
        else:
            self._cap = cap
            self.sensor_mode = "mediapipe_webcam"
            print("[GestureService] Webcam & MediaPipe HandLandmarker aktif (Mode Telunjuk).")

    def set_active(self, active: bool):
        with self._lock:
            if self._tof is not None:
                try:
                    if not active:
                        self._tof.stop_ranging()
                        self._has_prev = False
                    else:
                        self._tof.start_ranging()
                except Exception:
                    pass
                return

            if not active:
                if self._cap is not None:
                    self._cap.release()
                    self._cap = None
                    self._has_prev = False
                    print("[GestureService] Kamera dimatikan (Touchless OFF).")
            else:
                if self._cap is None and hasattr(self, "_cv2"):
                    self._open_camera()

    def _update_smoothed_cursor(self, raw_x: float, raw_y: float) -> dict:
        mapped_x = _map_active_zone(raw_x, FRAME_MARGIN_X)
        mapped_y = _map_active_zone(raw_y, FRAME_MARGIN_Y)

        if not self._has_prev:
            self._smooth_x = mapped_x
            self._smooth_y = mapped_y
            self._has_prev = True
        else:
            if math.hypot(mapped_x - self._smooth_x, mapped_y - self._smooth_y) > DEADZONE:
                self._smooth_x = EMA_ALPHA * mapped_x + (1.0 - EMA_ALPHA) * self._smooth_x
                self._smooth_y = EMA_ALPHA * mapped_y + (1.0 - EMA_ALPHA) * self._smooth_y

        return {
            "x": round(self._smooth_x, 4),
            "y": round(self._smooth_y, 4),
            "visible": True,
            "ts": time.time(),
        }

    def _poll_tof_cursor(self) -> dict:
        if not self._tof or not self._tof.data_ready():
            return {"x": self._smooth_x, "y": self._smooth_y, "visible": self._has_prev}
        data = self._tof.get_data()
        distances = getattr(data, "distance_mm", None)
        if not distances:
            return {"x": self._smooth_x, "y": self._smooth_y, "visible": False}
        # Cari zona terdekat pada matriks 8x8 dalam jarak tangan (80mm - 600mm)
        best_idx = -1
        best_mm = 600
        for idx in range(min(64, len(distances))):
            d = distances[idx]
            if 80 <= d < best_mm:
                best_mm = d
                best_idx = idx
        if best_idx < 0:
            self._has_prev = False
            return {"x": self._smooth_x, "y": self._smooth_y, "visible": False}
        row, col = divmod(best_idx, 8)
        raw_x = 1.0 - (col + 0.5) / 8.0
        raw_y = (row + 0.5) / 8.0
        return self._update_smoothed_cursor(raw_x, raw_y)

    def poll_cursor(self) -> dict:
        """Mengembalikan koordinat kursor dari ToF VL53L5CX atau ujung jari telunjuk MediaPipe."""
        with self._lock:
            if self._tof is not None:
                return self._poll_tof_cursor()
            if not self._cap or (not self._hands and not self._landmarker):
                return {"x": self._smooth_x, "y": self._smooth_y, "visible": False}

            ok, frame = self._cap.read()
        if not ok:
            return {"x": self._smooth_x, "y": self._smooth_y, "visible": False}

        frame = self._cv2.flip(frame, 1)
        rgb = self._cv2.cvtColor(frame, self._cv2.COLOR_BGR2RGB)

        landmarks = None
        if self._hands:
            result = self._hands.process(rgb)
            if result.multi_hand_landmarks:
                landmarks = result.multi_hand_landmarks[0].landmark
        elif self._landmarker:
            mp_image = self._mp.Image(
                image_format=self._mp.ImageFormat.SRGB, data=rgb
            )
            result = self._landmarker.detect(mp_image)
            if result.hand_landmarks:
                landmarks = result.hand_landmarks[0]

        if landmarks and _is_index_pointing(landmarks):
            tip = landmarks[8]  # INDEX_FINGER_TIP
            return self._update_smoothed_cursor(tip.x, tip.y)

        self._has_prev = False
        return {"x": self._smooth_x, "y": self._smooth_y, "visible": False}

    def close(self):
        if self._cap:
            self._cap.release()
            self._cap = None
        if self._hands:
            self._hands.close()
            self._hands = None
        if self._landmarker:
            self._landmarker.close()
            self._landmarker = None
