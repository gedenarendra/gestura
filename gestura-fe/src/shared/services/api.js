export const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/api/v1";
export const WS_BASE = import.meta.env.VITE_WS_BASE || "ws://localhost:4000/ws/staff-dashboard";
export const EDGE_WS_BASE = import.meta.env.VITE_EDGE_WS_BASE || "ws://localhost:8765";
export const DEFAULT_ROOM_ID =
  import.meta.env.VITE_ROOM_ID || "33333333-3333-4333-8333-333333333101";
export const DEFAULT_DEVICE_ID =
  import.meta.env.VITE_DEVICE_ID || "22222222-2222-4222-8222-222222222101";

const MENU_CACHE_KEY = `gestura_menu_cache_${DEFAULT_ROOM_ID}`;

async function request(path, { method = "GET", body, signal } = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

export async function fetchRoomConfig(roomId = DEFAULT_ROOM_ID, signal) {
  return request(`/rooms/${roomId}/config`, { signal });
}

export async function fetchRoomMenu(roomId = DEFAULT_ROOM_ID, signal) {
  try {
    const data = await request(`/rooms/${roomId}/menu`, { signal });
    try {
      localStorage.setItem(MENU_CACHE_KEY, JSON.stringify(data.items || []));
    } catch {
      // Ignore storage quota errors
    }
    return { items: data.items || [], fromCache: false };
  } catch (err) {
    if (err?.name === "AbortError") throw err;
    const cached = localStorage.getItem(MENU_CACHE_KEY);
    if (cached) {
      try {
        return { items: JSON.parse(cached), fromCache: true };
      } catch {
        localStorage.removeItem(MENU_CACHE_KEY);
      }
    }
    throw err;
  }
}

export async function createOrder({ roomId = DEFAULT_ROOM_ID, items, inputMode = "touch" }) {
  return request("/orders", {
    method: "POST",
    body: { room_id: roomId, items, input_mode: inputMode },
  });
}

export async function createServiceRequest({ roomId = DEFAULT_ROOM_ID, requestType, notes }) {
  return request("/service-requests", {
    method: "POST",
    body: { room_id: roomId, request_type: requestType, notes },
  });
}

export async function sendRoomControl({
  roomId = DEFAULT_ROOM_ID,
  target,
  command,
  value,
  inputMode = "touch",
}) {
  return request("/room-control", {
    method: "POST",
    body: { room_id: roomId, target, command, value, input_mode: inputMode },
  });
}

export async function updatePrivacyShield(deviceId = DEFAULT_DEVICE_ID, patch = {}) {
  return request(`/devices/${deviceId}/privacy-shield`, {
    method: "PATCH",
    body: patch,
  });
}
