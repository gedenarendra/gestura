const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:4000/api/v1";
export const WS_BASE = import.meta.env.VITE_WS_BASE || "ws://localhost:4000/ws/staff-dashboard";

let onUnauthorizedHandler = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorizedHandler = fn;
}

export async function apiRequest(path, { method = "GET", body, token, signal } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token && onUnauthorizedHandler) {
    onUnauthorizedHandler();
  }
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data;
}
