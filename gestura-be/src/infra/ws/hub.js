import { WebSocketServer } from "ws";
import { URL } from "node:url";
import { verifyDeviceJwt, verifyStaffJwt } from "../middleware/auth.js";
import { handleSignalingMessage, clearCallStateForRoom } from "../../features/calls/callSignaling.js";

const clients = new Set();

function safeSend(ws, data) {
  if (!ws || ws.readyState !== 1) return false;
  try {
    const serialized = typeof data === "string" ? data : JSON.stringify(data);
    ws.send(serialized);
    return true;
  } catch (err) {
    console.warn("[ws] send failed:", err?.message);
    return false;
  }
}

export function attachWebSocketHub(server) {
  const wss = new WebSocketServer({ server, path: "/ws/staff-dashboard" });

  // Heartbeat ping/pong to evict half-open TCP connections
  const heartbeatInterval = setInterval(() => {
    for (const client of clients) {
      if (client.isAlive === false) {
        clients.delete(client);
        client.ws.terminate();
        continue;
      }
      client.isAlive = false;
      try {
        client.ws.ping();
      } catch {
        clients.delete(client);
      }
    }
  }, 30_000);

  wss.on("close", () => clearInterval(heartbeatInterval));

  wss.on("connection", (ws, req) => {
    const url = new URL(req.url, "http://localhost");
    const clientType = url.searchParams.get("clientType") || "staff";
    const token = url.searchParams.get("token");
    const roomId = url.searchParams.get("roomId") || null;

    let role = url.searchParams.get("role") || null;
    let propertyId = url.searchParams.get("propertyId") || null;
    let userId = null;

    if (clientType === "staff") {
      if (token) {
        try {
          const verified = verifyStaffJwt(token);
          role = verified.role;
          propertyId = verified.propertyId;
          userId = verified.userId;
        } catch {
          ws.close(4001, "Token staf tidak valid.");
          return;
        }
      } else if (process.env.NODE_ENV === "production") {
        ws.close(4001, "Token autentikasi staf diperlukan.");
        return;
      }
    } else if (clientType === "room") {
      if (token) {
        try {
          const verified = verifyDeviceJwt(token);
          if (verified.roomId && roomId && verified.roomId !== roomId) {
            ws.close(4001, "Token perangkat tidak cocok dengan kamar target.");
            return;
          }
          propertyId = verified.propertyId || propertyId;
        } catch {
          ws.close(4001, "Token perangkat tidak valid.");
          return;
        }
      } else if (process.env.NODE_ENV === "production") {
        ws.close(4001, "Token autentikasi perangkat diperlukan.");
        return;
      }
    } else {
      ws.close(4001, "clientType WebSocket tidak valid.");
      return;
    }

    const meta = { ws, clientType, roomId, role, propertyId, userId, isAlive: true };
    clients.add(meta);

    ws.on("pong", () => {
      meta.isAlive = true;
    });

    safeSend(ws, {
      event: "connected",
      payload: { clientType, roomId, role, propertyId },
    });

    ws.on("message", async (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        await handleSignalingMessage(meta, data, { clients, safeSend });
      } catch (err) {
        console.warn("[ws] invalid message:", err?.message);
      }
    });

    ws.on("error", (err) => {
      console.warn("[ws] socket error:", err?.message);
      clients.delete(meta);
    });

    ws.on("close", () => {
      clients.delete(meta);
      if (clientType === "room" && roomId) {
        clearCallStateForRoom(roomId);
      }
    });
  });

  return wss;
}

export function broadcastToStaff(event, payload, propertyId = null) {
  const message = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (client.ws.readyState !== 1 || client.clientType !== "staff") continue;
    if (propertyId && client.propertyId && client.propertyId !== propertyId) continue;
    safeSend(client.ws, message);
  }
}

export function sendToRoom(roomId, event, payload) {
  const message = JSON.stringify({ event, payload });
  for (const client of clients) {
    if (
      client.ws.readyState === 1 &&
      client.clientType === "room" &&
      client.roomId === roomId
    ) {
      safeSend(client.ws, message);
    }
  }
}
