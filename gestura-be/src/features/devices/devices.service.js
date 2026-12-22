import crypto from "node:crypto";
import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { broadcastToStaff, sendToRoom } from "../../infra/ws/hub.js";

const OTA_SIGNING_SECRET =
  process.env.OTA_SIGNING_SECRET || "gestura-dev-ota-signing-secret";

function normalizeShield(raw) {
  return typeof raw === "object" && raw !== null ? raw : {};
}

function signOtaManifest(deviceId, targetVersion, issuedAt) {
  return crypto
    .createHmac("sha256", OTA_SIGNING_SECRET)
    .update(`${deviceId}:${targetVersion}:${issuedAt}`)
    .digest("hex");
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

export async function recordDeviceHeartbeat(
  deviceId,
  { firmware_version, privacy_shield_status, ota_ack }
) {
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
        ...(typeof privacy_shield_status.temperatureC === "number"
          ? { temperatureC: privacy_shield_status.temperatureC }
          : {}),
        ...(typeof privacy_shield_status.motionDetected === "boolean"
          ? { motionDetected: privacy_shield_status.motionDetected }
          : {}),
        ...(typeof privacy_shield_status.irLastCommand === "string"
          ? { irLastCommand: privacy_shield_status.irLastCommand }
          : {}),
        ...(typeof privacy_shield_status.gestureMode === "string"
          ? { gestureMode: privacy_shield_status.gestureMode }
          : {}),
        ...(typeof privacy_shield_status.sensorMode === "string"
          ? { sensorMode: privacy_shield_status.sensorMode }
          : {}),
      };
    }

    let nextOtaState = undefined;
    if (ota_ack && typeof ota_ack === "object" && ota_ack.version) {
      const prevOta = normalizeShield(existing.ota_state);
      nextOtaState = {
        ...prevOta,
        status: ota_ack.status === "rejected" ? "rejected" : "applied",
        appliedAt: new Date().toISOString(),
        ...(ota_ack.reason ? { reason: String(ota_ack.reason) } : {}),
      };
      await tx.auditLog.create({
        data: {
          actor_role: "edge_device",
          action: ota_ack.status === "rejected" ? "OTA_REJECTED" : "OTA_APPLIED",
          target_id: deviceId,
          metadata: { version: String(ota_ack.version), reason: ota_ack.reason || null },
        },
      });
    }

    return tx.device.update({
      where: { id: deviceId },
      data: {
        last_heartbeat: new Date(),
        ...(firmware_version ? { firmware_version: String(firmware_version) } : {}),
        ...(mergedShield ? { privacy_shield_status: mergedShield } : {}),
        ...(nextOtaState ? { ota_state: nextOtaState } : {}),
      },
      include: {
        room: { select: { id: true, property_id: true, room_number: true, status_occupied: true } },
      },
    });
  });

  broadcastToStaff("device_heartbeat", device, device.room?.property_id || null);
  return device;
}

export async function deployOtaUpdate(deviceId, { target_version, release_notes, staff }) {
  assertUuid(deviceId, "device_id");
  const cleanVersion = String(target_version || "").trim();
  if (!cleanVersion) {
    throw new AppError(400, "target_version wajib diisi.");
  }

  const device = await prisma.$transaction(async (tx) => {
    const existing = await tx.device.findUnique({
      where: { id: deviceId },
      include: { room: { select: { id: true, property_id: true, room_number: true } } },
    });
    if (!existing) {
      throw new AppError(404, "Perangkat tidak ditemukan.");
    }
    if (staff?.propertyId && existing.room?.property_id !== staff.propertyId) {
      throw new AppError(403, "Akses perangkat lintas properti ditolak.");
    }

    const issuedAt = new Date().toISOString();
    const signature = signOtaManifest(deviceId, cleanVersion, issuedAt);
    const otaState = {
      pendingVersion: cleanVersion,
      previousVersion: existing.firmware_version,
      signature,
      algorithm: "HMAC-SHA256",
      issuedAt,
      status: "pending",
      releaseNotes: release_notes ? String(release_notes) : `Update ke ${cleanVersion}`,
    };

    const updated = await tx.device.update({
      where: { id: deviceId },
      data: { ota_state: otaState },
      include: {
        room: { select: { id: true, property_id: true, room_number: true, status_occupied: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        actor_role: staff.role,
        action: "OTA_DEPLOY_REQUESTED",
        target_id: deviceId,
        metadata: { target_version: cleanVersion, previous_version: existing.firmware_version, signature },
      },
    });

    return updated;
  });

  broadcastToStaff("device_heartbeat", device, device.room?.property_id || null);
  return device;
}

export async function rollbackOtaUpdate(deviceId, { staff }) {
  assertUuid(deviceId, "device_id");

  const device = await prisma.$transaction(async (tx) => {
    const existing = await tx.device.findUnique({
      where: { id: deviceId },
      include: { room: { select: { id: true, property_id: true, room_number: true } } },
    });
    if (!existing) {
      throw new AppError(404, "Perangkat tidak ditemukan.");
    }
    if (staff?.propertyId && existing.room?.property_id !== staff.propertyId) {
      throw new AppError(403, "Akses perangkat lintas properti ditolak.");
    }

    const prevOta = normalizeShield(existing.ota_state);
    const rollbackTarget = prevOta.previousVersion || "1.0.0-mvp";
    const issuedAt = new Date().toISOString();
    const signature = signOtaManifest(deviceId, rollbackTarget, issuedAt);

    const otaState = {
      pendingVersion: rollbackTarget,
      previousVersion: existing.firmware_version,
      signature,
      algorithm: "HMAC-SHA256",
      issuedAt,
      status: "rollback_pending",
      releaseNotes: `Rollback ke ${rollbackTarget}`,
    };

    const updated = await tx.device.update({
      where: { id: deviceId },
      data: { ota_state: otaState },
      include: {
        room: { select: { id: true, property_id: true, room_number: true, status_occupied: true } },
      },
    });

    await tx.auditLog.create({
      data: {
        actor_role: staff.role,
        action: "OTA_ROLLBACK_REQUESTED",
        target_id: deviceId,
        metadata: { rollback_target: rollbackTarget, from_version: existing.firmware_version, signature },
      },
    });

    return updated;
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
