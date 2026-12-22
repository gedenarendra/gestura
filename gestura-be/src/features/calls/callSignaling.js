import prisma from "../../infra/prisma.js";

const SIGNALING_EVENTS = new Set([
  "webrtc_offer",
  "webrtc_answer",
  "webrtc_ice_candidate",
  "webrtc_hangup",
  "webrtc_call_request",
]);

const ICE_BUFFER_TTL_MS = 30_000;
const activeCalls = new Map(); // roomId -> { answeredByStaffId: string | null, propertyId: string | null }
const iceBuffers = new Map();  // `${roomId}:${targetType}` -> Array<{ candidate, ts }>

function queueIceCandidate(roomId, targetType, payload) {
  const key = `${roomId}:${targetType}`;
  const now = Date.now();
  const list = (iceBuffers.get(key) || []).filter((item) => now - item.ts < ICE_BUFFER_TTL_MS);
  list.push({ payload, ts: now });
  iceBuffers.set(key, list.slice(-30));
}

function flushIceCandidates(roomId, targetType, sendFn) {
  const key = `${roomId}:${targetType}`;
  const list = iceBuffers.get(key);
  if (!list || list.length === 0) return;
  const now = Date.now();
  const fresh = list.filter((item) => now - item.ts < ICE_BUFFER_TTL_MS);
  if (fresh.length === 0) {
    iceBuffers.delete(key);
    return;
  }
  iceBuffers.set(key, fresh);
  for (const item of fresh) {
    sendFn("webrtc_ice_candidate", item.payload);
  }
}

export function clearCallStateForRoom(roomId) {
  if (!roomId) return;
  activeCalls.delete(roomId);
  iceBuffers.delete(`${roomId}:room`);
  iceBuffers.delete(`${roomId}:staff`);
}

export async function handleSignalingMessage(sender, data, { clients, safeSend }) {
  const { event, payload } = data || {};
  if (!event || !SIGNALING_EVENTS.has(event)) return false;

  const targetRoomId = payload?.roomId || sender.roomId;
  if (!targetRoomId) return true;

  // Resolve room propertyId once if not cached on sender or activeCalls
  let callState = activeCalls.get(targetRoomId);
  if (!callState) {
    const room = await prisma.room
      .findUnique({ where: { id: targetRoomId }, select: { property_id: true } })
      .catch(() => null);
    callState = {
      answeredByStaffId: null,
      propertyId: room?.property_id || sender.propertyId || null,
      updatedAt: Date.now(),
    };
    activeCalls.set(targetRoomId, callState);
  } else {
    callState.updatedAt = Date.now();
  }

  // Evict stale call states older than 5 minutes
  const staleCutoff = Date.now() - 300_000;
  for (const [rid, state] of activeCalls.entries()) {
    if ((state.updatedAt || 0) < staleCutoff) {
      clearCallStateForRoom(rid);
    }
  }

  // Tenant check for staff senders
  if (
    sender.clientType === "staff" &&
    callState.propertyId &&
    sender.propertyId &&
    sender.propertyId !== callState.propertyId
  ) {
    safeSend(sender.ws, {
      event: "webrtc_error",
      payload: { roomId: targetRoomId, message: "Akses panggilan lintas properti ditolak." },
    });
    return true;
  }

  // Prevent multiple receptionists answering the same call simultaneously
  if (sender.clientType === "staff" && event === "webrtc_answer") {
    const staffKey = sender.userId || sender.role || "staff";
    if (callState.answeredByStaffId && callState.answeredByStaffId !== staffKey) {
      safeSend(sender.ws, {
        event: "webrtc_call_claimed",
        payload: { roomId: targetRoomId },
      });
      return true;
    }
    callState.answeredByStaffId = staffKey;
  }

  if (event === "webrtc_hangup") {
    clearCallStateForRoom(targetRoomId);
  }

  const outboundPayload = { ...payload, roomId: targetRoomId };
  let delivered = false;

  for (const client of clients) {
    if (client.ws === sender.ws || client.ws.readyState !== 1) continue;

    if (sender.clientType === "room" && client.clientType === "staff") {
      if (callState.propertyId && client.propertyId && client.propertyId !== callState.propertyId) {
        continue;
      }
      safeSend(client.ws, { event, payload: outboundPayload });
      delivered = true;
      if (event === "webrtc_offer") {
        flushIceCandidates(targetRoomId, "staff", (ev, pl) =>
          safeSend(client.ws, { event: ev, payload: pl })
        );
      }
    } else if (
      sender.clientType === "staff" &&
      client.clientType === "room" &&
      client.roomId === targetRoomId
    ) {
      safeSend(client.ws, { event, payload: outboundPayload });
      delivered = true;
      if (event === "webrtc_answer") {
        flushIceCandidates(targetRoomId, "room", (ev, pl) =>
          safeSend(client.ws, { event: ev, payload: pl })
        );
      }
    }
  }

  if (event === "webrtc_ice_candidate" && !delivered) {
    const targetType = sender.clientType === "room" ? "staff" : "room";
    queueIceCandidate(targetRoomId, targetType, outboundPayload);
  }

  return true;
}
