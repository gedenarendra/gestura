"""
Hardware & Privacy Shield Controller (Dual-Mode: Laptop Simulation & Raspberry Pi 4 GPIO).
Mengelola:
- Privasi Fisik 3 Lapis: Reed Switch rana ToF, Saklar Mute Mikrofon, Mode Kamar Kosong
- Sensor Lingkungan: Suhu DS18B20 & PIR AM312
- Kontrol Kamar: Tuya WiFi IR Blaster (AC) & Relay 2-Channel 5V (Lampu)
"""

import glob
import os
import random
import time


class HardwareService:
    def __init__(self, simulation_mode: bool = True):
        self.simulation_mode = simulation_mode
        self._last_motion_tick = time.time()
        self._tuya_ir = None
        self.state = {
            "shutterClosed": False,
            "micMuted": False,
            "vacantMode": False,
            "temperatureC": 24.5,
            "acTemp": 22,
            "mainLightOn": True,
            "nightLampOn": False,
            "motionDetected": True,
            "irLastCommand": "Standby (AC 22°C)",
            "sensorMode": "simulation" if simulation_mode else "raspberry_pi_4",
        }

        if not self.simulation_mode:
            self._init_raspberry_pi_gpio()
            self._init_tuya_ir()

    def _init_raspberry_pi_gpio(self):
        # Implementasi GPIO untuk Raspberry Pi 4 (Pin BCM)
        # Reed Switch Rana ToF: GPIO 17 (INPUT PULL_UP)
        # Saklar Mute Mikrofon: GPIO 27 (INPUT PULL_UP)
        # Sensor Gerak PIR AM312: GPIO 22 (INPUT)
        # Relay Lampu Utama: GPIO 23 (OUTPUT)
        # Relay Lampu Tidur: GPIO 24 (OUTPUT)
        try:
            import RPi.GPIO as GPIO  # type: ignore

            GPIO.setmode(GPIO.BCM)
            GPIO.setup(17, GPIO.IN, pull_up_down=GPIO.PUD_UP)
            GPIO.setup(27, GPIO.IN, pull_up_down=GPIO.PUD_UP)
            GPIO.setup(22, GPIO.IN)
            GPIO.setup(23, GPIO.OUT)
            GPIO.setup(24, GPIO.OUT)
            self._gpio = GPIO
            self.state["sensorMode"] = "raspberry_pi_4"
        except ImportError:
            print("[HardwareService] RPi.GPIO tidak ditemukan, beralih ke SIMULATION_MODE.")
            self.simulation_mode = True
            self.state["sensorMode"] = "simulation"

    def _init_tuya_ir(self):
        dev_id = os.getenv("TUYA_DEVICE_ID")
        dev_ip = os.getenv("TUYA_DEVICE_IP")
        local_key = os.getenv("TUYA_LOCAL_KEY")
        if not (dev_id and dev_ip and local_key):
            return
        try:
            import tinytuya  # type: ignore

            self._tuya_ir = tinytuya.IRRemoteControlDevice(
                dev_id=dev_id, address=dev_ip, local_key=local_key
            )
            self._tuya_ir.set_version(float(os.getenv("TUYA_PROTOCOL_VERSION", "3.4")))
            print("[HardwareService] Tuya WiFi IR Blaster terhubung.")
        except Exception as exc:
            print(f"[HardwareService] Tuya IR tidak aktif ({exc}); menggunakan mode log.")

    def _read_ds18b20(self) -> float | None:
        devices = glob.glob("/sys/bus/w1/devices/28-*/w1_slave")
        if not devices:
            return None
        try:
            with open(devices[0], "r", encoding="utf-8") as f:
                lines = f.readlines()
            if len(lines) >= 2 and "YES" in lines[0]:
                pos = lines[1].find("t=")
                if pos != -1:
                    return round(float(lines[1][pos + 2 :]) / 1000.0, 1)
        except Exception:
            pass
        return None

    def read_sensors(self) -> dict:
        if self.simulation_mode:
            # Simulasi fluktuasi suhu DS18B20 ringan & deteksi gerak PIR AM312
            delta = random.choice([-0.1, 0.0, 0.1])
            self.state["temperatureC"] = round(
                max(20.0, min(29.0, self.state["temperatureC"] + delta)), 1
            )
            now = time.time()
            if now - self._last_motion_tick > 20:
                self._last_motion_tick = now
                self.state["motionDetected"] = not self.state["vacantMode"] and random.random() > 0.25
            return dict(self.state)

        # Pembacaan GPIO & DS18B20 nyata di Raspberry Pi 4
        self.state["shutterClosed"] = self._gpio.input(17) == self._gpio.LOW
        self.state["micMuted"] = self._gpio.input(27) == self._gpio.LOW
        self.state["motionDetected"] = bool(self._gpio.input(22))
        real_temp = self._read_ds18b20()
        if real_temp is not None:
            self.state["temperatureC"] = real_temp
        return dict(self.state)

    def set_shield_flag(self, key: str, value: bool):
        if key in ("shutterClosed", "micMuted", "vacantMode"):
            self.state[key] = bool(value)

    def execute_room_control(self, action: str, value=None):
        if action == "sleep_mode":
            self.state["mainLightOn"] = False
            self.state["nightLampOn"] = True
            self.state["acTemp"] = 24
            self.state["irLastCommand"] = "AC -> 24°C (Mode Tidur)"
            print("[HardwareService] Mode Tidur: Relay lampu utama OFF, AC IR -> 24°C")
        elif action == "set_ac" and value is not None:
            self.state["acTemp"] = int(value)
            self.state["irLastCommand"] = f"AC -> {self.state['acTemp']}°C"
            if self._tuya_ir:
                try:
                    self._tuya_ir.send_button(f"temp_{self.state['acTemp']}")
                except Exception as exc:
                    print(f"[HardwareService] Gagal kirim IR Tuya: {exc}")
            print(f"[HardwareService] Tuya IR Blaster: Set AC -> {self.state['acTemp']}°C")
        elif action == "lights_off":
            self.state["mainLightOn"] = False
            print("[HardwareService] Relay 2-Ch: Lampu utama OFF")
        elif action == "lights_on":
            self.state["mainLightOn"] = True
            print("[HardwareService] Relay 2-Ch: Lampu utama ON")
        elif action == "curtains_open":
            self.state["curtainPos"] = 100
            print("[HardwareService] Tirai: Dibuka penuh (100%)")
        elif action == "curtains_close":
            self.state["curtainPos"] = 0
            print("[HardwareService] Tirai: Ditutup penuh (0%)")
        elif action == "set_touchless" and value is not None:
            self.set_shield_flag("shutterClosed", not bool(value))
            print(f"[HardwareService] Touchless -> {'ON' if value else 'OFF'}")
        elif action == "set_sound" and value is not None:
            self.set_shield_flag("micMuted", not bool(value))
            print(f"[HardwareService] Sound -> {'ON' if value else 'OFF'}")

        if not self.simulation_mode and hasattr(self, "_gpio"):
            self._gpio.output(23, self._gpio.HIGH if self.state["mainLightOn"] else self._gpio.LOW)
            self._gpio.output(24, self._gpio.HIGH if self.state["nightLampOn"] else self._gpio.LOW)
