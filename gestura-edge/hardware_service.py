"""
Hardware & Privacy Shield Controller (Dual-Mode: Laptop Simulation & Raspberry Pi 4 GPIO).
Mengelola:
- Privasi Fisik 3 Lapis: Reed Switch rana ToF, Saklar Mute Mikrofon, Mode Kamar Kosong
- Sensor Lingkungan: Suhu DS18B20 & PIR AM312
- Kontrol Kamar: Tuya WiFi IR Blaster (AC) & Relay 2-Channel 5V (Lampu)
"""

import os
import random


class HardwareService:
    def __init__(self, simulation_mode: bool = True):
        self.simulation_mode = simulation_mode
        self.state = {
            "shutterClosed": False,
            "micMuted": False,
            "vacantMode": False,
            "temperatureC": 24.5,
            "acTemp": 22,
            "mainLightOn": True,
            "nightLampOn": False,
        }

        if not self.simulation_mode:
            self._init_raspberry_pi_gpio()

    def _init_raspberry_pi_gpio(self):
        # Implementasi GPIO untuk Raspberry Pi 4 (Pin BCM)
        # Reed Switch Rana ToF: GPIO 17 (INPUT PULL_UP)
        # Saklar Mute Mikrofon: GPIO 27 (INPUT PULL_UP)
        # Relay Lampu Utama: GPIO 23 (OUTPUT)
        # Relay Lampu Tidur: GPIO 24 (OUTPUT)
        try:
            import RPi.GPIO as GPIO  # type: ignore

            GPIO.setmode(GPIO.BCM)
            GPIO.setup(17, GPIO.IN, pull_up_down=GPIO.PUD_UP)
            GPIO.setup(27, GPIO.IN, pull_up_down=GPIO.PUD_UP)
            GPIO.setup(23, GPIO.OUT)
            GPIO.setup(24, GPIO.OUT)
            self._gpio = GPIO
        except ImportError:
            print("[HardwareService] RPi.GPIO tidak ditemukan, beralih ke SIMULATION_MODE.")
            self.simulation_mode = True

    def read_sensors(self) -> dict:
        if self.simulation_mode:
            # Simulasi fluktuasi suhu DS18B20 ringan
            delta = random.choice([-0.1, 0.0, 0.1])
            self.state["temperatureC"] = round(
                max(20.0, min(29.0, self.state["temperatureC"] + delta)), 1
            )
            return dict(self.state)

        # Pembacaan GPIO nyata di Raspberry Pi 4
        self.state["shutterClosed"] = self._gpio.input(17) == self._gpio.LOW
        self.state["micMuted"] = self._gpio.input(27) == self._gpio.LOW
        return dict(self.state)

    def set_shield_flag(self, key: str, value: bool):
        if key in ("shutterClosed", "micMuted", "vacantMode"):
            self.state[key] = bool(value)

    def execute_room_control(self, action: str, value=None):
        if action == "sleep_mode":
            self.state["mainLightOn"] = False
            self.state["nightLampOn"] = True
            self.state["acTemp"] = 24
            print("[HardwareService] Mode Tidur: Relay lampu utama OFF, AC IR -> 24°C")
        elif action == "set_ac" and value is not None:
            self.state["acTemp"] = int(value)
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
