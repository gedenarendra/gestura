import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { broadcastToStaff, sendToRoom } from "../../infra/ws/hub.js";

const ALLOWED_TYPES = new Set([
  "housekeeping",
  "call_receptionist",
  "emergency",
  "webrtc_call",
]);
const VALID_STATUSES = new Set(["Baru", "Diproses", "Selesai"]);
const ALLOWED_TRANSITIONS = {
  Baru: new Set(["Baru", "Diproses", "Selesai"]),
  Diproses: new Set(["Diproses", "Selesai"]),
  Selesai: new Set(["Selesai"]),
};

export async function listServiceRequests({ roomId, status, staff }) {
  const where = {};
  if (roomId) {
    assertUuid(String(roomId), "roomId");
    where.room_id = String(roomId);
  }
  if (status) {
    where.status = String(status);
  }
  if (staff?.propertyId) {
    where.room = { property_id: staff.propertyId };
  }

  return prisma.serviceRequest.findMany({
    where,
    include: {
      room: { select: { id: true, room_number: true, property_id: true } },
    },
    orderBy: { created_at: "desc" },
    take: 100,
  });
}

export async function createServiceRequest({ room_id, request_type, notes }) {
  if (!room_id || !ALLOWED_TYPES.has(request_type)) {
    throw new AppError(400, "room_id dan request_type valid wajib diisi.");
  }
  assertUuid(room_id, "room_id");

  const room = await prisma.room.findUnique({
    where: { id: room_id },
    select: { id: true, property_id: true },
  });
  if (!room) {
    throw new AppError(404, "Kamar tidak ditemukan.");
  }

  const request = await prisma.serviceRequest.create({
    data: {
      room_id,
      request_type,
      notes: notes ? String(notes) : null,
      status: "Baru",
    },
    include: {
      room: { select: { id: true, room_number: true, property_id: true } },
    },
  });

  broadcastToStaff("new_service_request", request, room.property_id);
  sendToRoom(room_id, "service_request_created", request);

  return request;
}

export async function updateServiceRequestStatus({ requestId, status, staff }) {
  assertUuid(requestId, "service_request_id");
  if (!VALID_STATUSES.has(status)) {
    throw new AppError(400, "Status harus Baru, Diproses, atau Selesai.");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.serviceRequest.findUnique({
      where: { id: requestId },
      include: { room: { select: { property_id: true } } },
    });
    if (!existing) {
      throw new AppError(404, "Permintaan layanan tidak ditemukan.");
    }
    if (staff?.propertyId && existing.room.property_id !== staff.propertyId) {
      throw new AppError(403, "Akses permintaan layanan lintas properti ditolak.");
    }

    const allowedNext = ALLOWED_TRANSITIONS[existing.status] || VALID_STATUSES;
    if (!allowedNext.has(status)) {
      throw new AppError(
        409,
        `Transisi status dari '${existing.status}' ke '${status}' tidak diizinkan.`
      );
    }

    const elapsedSec = Math.max(
      1,
      Math.round((Date.now() - existing.created_at.getTime()) / 1000)
    );

    const record = await tx.serviceRequest.update({
      where: { id: requestId },
      data: {
        status,
        response_time_sec:
          existing.response_time_sec ?? (status !== "Baru" ? elapsedSec : null),
      },
      include: {
        room: { select: { id: true, room_number: true, property_id: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        actor_role: staff.role,
        action: `SERVICE_REQUEST_${status.toUpperCase()}`,
        target_id: record.id,
        metadata: {
          request_type: record.request_type,
          response_time_sec: record.response_time_sec,
        },
      },
    });

    return record;
  });

  sendToRoom(updated.room_id, "service_request_updated", updated);
  broadcastToStaff("service_request_updated", updated, updated.room.property_id);

  return updated;
}
