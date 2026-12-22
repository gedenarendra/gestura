import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { broadcastToStaff, sendToRoom } from "../../infra/ws/hub.js";

function normalizeShield(raw) {
  return typeof raw === "object" && raw !== null ? raw : {};
}

export async function listDevicesByProperty(propertyId) {
  return prisma.device.findMany({
    where: {
      room: { property_id: propertyId },
    },
    include: {
      room: {
        select: {
          id: true,
          room_number: true,
          status_occupied: true,
          property: { select: { id: true, name: true } },
        },
      },
    },
    orderBy: { serial_number: "asc" },
  });
}

export async function recordDeviceHeartbeat(deviceId, { firmware_version, privacy_shield_status }) {
  assertUuid(deviceId, "device_id");

  const device = await prisma.$transaction(async (tx) => {
    const existing = await tx.device.findUnique({
      where: { id: deviceId },
      include: {
        room: { select: { id: true, property_id: true, room_number: true, status_occupied: true } },
      },
    });
    if (!existing) {
      throw new AppError(404, "Perangkat tidak ditemukan.");
    }

    const prevShield = normalizeShield(existing.privacy_shield_status);
    let mergedShield = undefined;

    if (privacy_shield_status && typeof privacy_shield_status === "object") {
      // Preserve vacantMode controlled by receptionist occupancy state
      mergedShield = {
        ...prevShield,
        ...(typeof privacy_shield_status.shutterClosed === "boolean"
          ? { shutterClosed: privacy_shield_status.shutterClosed }
          : {}),
        ...(typeof privacy_shield_status.micMuted === "boolean"
          ? { micMuted: privacy_shield_status.micMuted }
          : {}),
      };
    }

    return tx.device.update({
      where: { id: deviceId },
      data: {
        last_heartbeat: new Date(),
        ...(firmware_version ? { firmware_version: String(firmware_version) } : {}),
        ...(mergedShield ? { privacy_shield_status: mergedShield } : {}),
      },
      include: {
        room: { select: { id: true, property_id: true, room_number: true, status_occupied: true } },
      },
    });
  });

  broadcastToStaff("device_heartbeat", device, device.room?.property_id || null);
  return device;
}

export async function updatePrivacyShield(deviceId, body) {
  assertUuid(deviceId, "device_id");

  const { updated, roomId, propertyId } = await prisma.$transaction(async (tx) => {
    const existing = await tx.device.findUnique({
      where: { id: deviceId },
      include: { room: { select: { id: true, property_id: true } } },
    });
    if (!existing) {
      throw new AppError(404, "Perangkat tidak ditemukan.");
    }

    const prevShield = normalizeShield(existing.privacy_shield_status);
    const nextShield = {
      ...prevShield,
      ...(typeof body.shutterClosed === "boolean" ? { shutterClosed: body.shutterClosed } : {}),
      ...(typeof body.micMuted === "boolean" ? { micMuted: body.micMuted } : {}),
      ...(typeof body.vacantMode === "boolean" ? { vacantMode: body.vacantMode } : {}),
    };

    const dev = await tx.device.update({
      where: { id: deviceId },
      data: { privacy_shield_status: nextShield },
    });

    return {
      updated: dev,
      roomId: existing.room?.id || null,
      propertyId: existing.room?.property_id || null,
    };
  });

  if (roomId) {
    sendToRoom(roomId, "privacy_shield_updated", updated.privacy_shield_status);
  }
  broadcastToStaff("device_heartbeat", updated, propertyId);

  return updated;
}
