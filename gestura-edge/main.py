"""
Gestura Edge Service (Raspberry Pi 4 / Laptop Simulation)
Menjalankan:
1. WebSocket lokal ws://localhost:8765 untuk komunikasi ke UI React (gestura-fe)
2. Loop pembacaan sensor privasi fisik, gestur MediaPipe, & heartbeat ke gestura-be
"""

import asyncio
import hashlib
import hmac
import json
import os
import requests
import websockets
from dotenv import load_dotenv

from hardware_service import HardwareService
from gesture_service import GestureService
from voice_service import VoiceService, parse_voice_intent

load_dotenv()

SIMULATION_MODE = os.getenv("SIMULATION_MODE", "true").lower() == "true"
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:4000/api/v1")
DEVICE_ID = os.getenv("DEVICE_ID", "22222222-2222-4222-8222-222222222101")
ROOM_ID = os.getenv("ROOM_ID", "33333333-3333-4333-8333-333333333101")
FIRMWARE_VERSION = os.getenv("FIRMWARE_VERSION", "1.0.0-mvp")
OTA_SIGNING_SECRET = os.getenv("OTA_SIGNING_SECRET", "gestura-dev-ota-signing-secret")
EDGE_WS_PORT = int(os.getenv("EDGE_WS_PORT", "8765"))
PENDING_OTA_ACK = None

hardware = HardwareService(simulation_mode=SIMULATION_MODE)
gesture = GestureService(simulation_mode=SIMULATION_MODE)
voice = VoiceService(os.getenv("VOSK_MODEL_PATH", "./models/vosk-model-small-en-us-0.15"))

CONNECTED_CLIENTS = set()
HTTP_SESSION = requests.Session()


def _verify_ota_signature(ota_state: dict) -> bool:
    target = ota_state.get("pendingVersion")
    issued_at = ota_state.get("issuedAt")
    signature = ota_state.get("signature")
    if not (target and issued_at and signature):
        return False
    expected = hmac.new(
        OTA_SIGNING_SECRET.encode("utf-8"),
        f"{DEVICE_ID}:{target}:{issued_at}".encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    return hmac.compare_digest(expected, str(signature))


def _post_heartbeat(sensors: dict, timeout: float = 3.0) -> dict | None:
    global PENDING_OTA_ACK
    payload = {
        "firmware_version": FIRMWARE_VERSION,
        "privacy_shield_status": {
            **sensors,
            "gestureMode": gesture.sensor_mode,
        },
    }
    if PENDING_OTA_ACK is not None:
        payload["ota_ack"] = PENDING_OTA_ACK

    resp = HTTP_SESSION.post(
        f"{BACKEND_URL}/devices/{DEVICE_ID}/heartbeat",
        json=payload,
        timeout=timeout,
    )
    if resp.ok:
        PENDING_OTA_ACK = None
        return resp.json()
    return None


def _shield_tuple(sensors: dict) -> tuple[bool, bool, bool]:
    return (
        bool(sensors.get("shutterClosed")),
        bool(sensors.get("micMuted")),
        bool(sensors.get("vacantMode")),
    )


def _sync_shield_services(sensors: dict):
    gesture.set_active(not sensors["shutterClosed"] and not sensors["vacantMode"])
    voice.set_active(not sensors["micMuted"] and not sensors["vacantMode"])


async def _apply_shield_update(sensors: dict, sync_backend: bool = False):
    _sync_shield_services(sensors)
    if sensors["shutterClosed"] or sensors["vacantMode"]:
        await broadcast_to_ui("gesture_cursor", {"x": 0.5, "y": 0.5, "visible": False})
    await broadcast_to_ui("hardware_status", sensors)
    if sync_backend:
        try:
            await asyncio.to_thread(_post_heartbeat, sensors, 2.0)
        except Exception as exc:
            print(f"[Edge] Heartbeat sync gagal: {exc}")


async def broadcast_to_ui(msg_type: str, payload: dict):
    if not CONNECTED_CLIENTS:
        return
    raw = json.dumps({"type": msg_type, "payload": payload})
    clients = list(CONNECTED_CLIENTS)
    results = await asyncio.gather(
        *[ws.send(raw) for ws in clients],
        return_exceptions=True,
    )
    for ws, res in zip(clients, results):
        if isinstance(res, Exception):
            CONNECTED_CLIENTS.discard(ws)


async def handle_ws_client(websocket):
    CONNECTED_CLIENTS.add(websocket)
    try:
        await websocket.send(
            json.dumps({"type": "hardware_status", "payload": hardware.read_sensors()})
        )
        async for raw in websocket:
            try:
                data = json.loads(raw)
                msg_type = data.get("type")
                payload = data.get("payload") or {}

                if msg_type in ("toggle_shield", "sync_shield"):
                    for k, v in payload.items():
                        hardware.set_shield_flag(k, v)
                    await _apply_shield_update(hardware.read_sensors(), sync_backend=True)

                elif msg_type == "room_control":
                    hardware.execute_room_control(
                        payload.get("action", ""), payload.get("value")
                    )

                elif msg_type == "simulate_voice":
                    sensors = hardware.read_sensors()
                    if not sensors["micMuted"] and not sensors["vacantMode"]:
                        intent = parse_voice_intent(payload.get("transcript", ""))
                        if intent:
                            hardware.execute_room_control(intent["action"], intent.get("value"))
                            await broadcast_to_ui("voice_intent", intent)
                            if intent["action"] in ("set_touchless", "set_sound"):
                                await _apply_shield_update(hardware.read_sensors(), sync_backend=True)
            except Exception as exc:
                print(f"[Edge] WS message error: {exc}")
    finally:
        CONNECTED_CLIENTS.discard(websocket)


async def sensor_and_gesture_loop():
    last_visible = False
    last_shield = None
    while True:
        sensors = hardware.read_sensors()
        current_shield = _shield_tuple(sensors)
        if current_shield != last_shield:
            last_shield = current_shield
            await _apply_shield_update(sensors, sync_backend=False)

        if not sensors["shutterClosed"] and not sensors["vacantMode"]:
            cursor = await asyncio.to_thread(gesture.poll_cursor)
            is_visible = bool(cursor.get("visible"))
            if is_visible or last_visible:
                await broadcast_to_ui("gesture_cursor", cursor)
            last_visible = is_visible
        elif last_visible:
            await broadcast_to_ui("gesture_cursor", {"x": 0.5, "y": 0.5, "visible": False})
            last_visible = False
        await asyncio.sleep(0.06)


async def voice_loop():
    while True:
        sensors = hardware.read_sensors()
        if not sensors["micMuted"] and not sensors["vacantMode"]:
            intent = await asyncio.to_thread(voice.poll_intent)
            if intent:
                hardware.execute_room_control(intent["action"], intent.get("value"))
                await broadcast_to_ui("voice_intent", intent)
                if intent["action"] in ("set_touchless", "set_sound"):
                    await _apply_shield_update(hardware.read_sensors(), sync_backend=True)
        else:
            voice.drain_queue()
        await asyncio.sleep(0.1)


async def heartbeat_loop():
    while True:
        sensors = hardware.read_sensors()
        await broadcast_to_ui("hardware_status", sensors)
        try:
            updated_device = await asyncio.to_thread(_post_heartbeat, sensors, 3.0)
            if updated_device:
                global FIRMWARE_VERSION, PENDING_OTA_ACK
                ota_state = updated_device.get("ota_state") or {}
                if ota_state.get("status") in ("pending", "rollback_pending"):
                    target_ver = ota_state.get("pendingVersion")
                    if _verify_ota_signature(ota_state):
                        print(f"[Edge OTA] Signature HMAC-SHA256 valid. Menerapkan {target_ver}...")
                        FIRMWARE_VERSION = str(target_ver)
                        PENDING_OTA_ACK = {"version": FIRMWARE_VERSION, "status": "applied"}
                    else:
                        print(f"[Edge OTA] Signature tidak valid untuk {target_ver}! Menolak.")
                        PENDING_OTA_ACK = {
                            "version": str(target_ver or ""),
                            "status": "rejected",
                            "reason": "Invalid HMAC-SHA256 signature",
                        }

                backend_shield = updated_device.get("privacy_shield_status") or {}
                before = _shield_tuple(hardware.read_sensors())
                if "vacantMode" in backend_shield:
                    hardware.set_shield_flag("vacantMode", bool(backend_shield["vacantMode"]))
                if SIMULATION_MODE:
                    if "shutterClosed" in backend_shield:
                        hardware.set_shield_flag(
                            "shutterClosed", bool(backend_shield["shutterClosed"])
                        )
                    if "micMuted" in backend_shield:
                        hardware.set_shield_flag("micMuted", bool(backend_shield["micMuted"]))
                updated_sensors = hardware.read_sensors()
                if _shield_tuple(updated_sensors) != before:
                    await _apply_shield_update(updated_sensors, sync_backend=False)
        except Exception as exc:
            print(f"[Edge] Heartbeat loop error: {exc}")
        await asyncio.sleep(15)


def sync_initial_state_from_db():
    try:
        resp = requests.get(f"{BACKEND_URL}/rooms/{ROOM_ID}/config", timeout=3)
        if resp.ok:
            data = resp.json()
            shield = data.get("device", {}).get("privacy_shield_status") or {}
            occupied = data.get("room", {}).get("status_occupied", True)
            hardware.set_shield_flag("shutterClosed", bool(shield.get("shutterClosed", False)))
            hardware.set_shield_flag("micMuted", bool(shield.get("micMuted", False)))
            hardware.set_shield_flag("vacantMode", not occupied)
            _sync_shield_services(hardware.read_sensors())
            print("[Edge] State awal disinkronkan dari PostgreSQL SSOT.")
    except Exception:
        print("[Edge] Backend belum aktif; menggunakan state default lokal.")


async def main():
    sync_initial_state_from_db()
    print(
        f"Gestura Edge Service aktif pada ws://localhost:{EDGE_WS_PORT} "
        f"(SIMULATION_MODE={SIMULATION_MODE})"
    )
    try:
        async with websockets.serve(handle_ws_client, "0.0.0.0", EDGE_WS_PORT):
            await asyncio.gather(sensor_and_gesture_loop(), voice_loop(), heartbeat_loop())
    finally:
        gesture.close()
        voice.close()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
