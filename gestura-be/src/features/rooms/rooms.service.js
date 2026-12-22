import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { broadcastToStaff, sendToRoom } from "../../infra/ws/hub.js";

const DEFAULT_ROOM_STATE = {
  acTemp: 24,
  acMode: "automatic",
  lightsOn: true,
  curtainPos: 50,
  doNotDisturb: false,
};

export async function listRoomsByProperty(propertyId) {
  return prisma.room.findMany({
    where: { property_id: propertyId },
    include: { device: true },
    orderBy: { room_number: "asc" },
  });
}

export async function getRoomConfig(roomId) {
  assertUuid(roomId, "room_id");
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    include: { property: true, device: true },
  });
  if (!room) {
    throw new AppError(404, "Kamar tidak ditemukan.");
  }
  return {
    room: {
      id: room.id,
      room_number: room.room_number,
      status_occupied: room.status_occupied,
      room_state: room.room_state,
    },
    property: {
      id: room.property.id,
      name: room.property.name,
      address: room.property.address,
      theme_config: room.property.theme_config,
    },
    device: room.device,
  };
}

export async function getRoomMenu(roomId) {
  assertUuid(roomId, "room_id");
  const room = await prisma.room.findUnique({
    where: { id: roomId },
    select: { property_id: true },
  });
  if (!room) {
    throw new AppError(404, "Kamar tidak ditemukan.");
  }
  const items = await prisma.menuItem.findMany({
    where: { property_id: room.property_id, is_available: true },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
  return { items, cached_at: new Date().toISOString() };
}

export async function updateRoomOccupancy({ roomId, statusOccupied, staff }) {
  assertUuid(roomId, "room_id");
  if (typeof statusOccupied !== "boolean") {
    throw new AppError(400, "status_occupied harus boolean.");
  }

  const updatedRoom = await prisma.$transaction(async (tx) => {
    const existing = await tx.room.findUnique({
      where: { id: roomId },
      include: { device: true },
    });
    if (!existing) {
      throw new AppError(404, "Kamar tidak ditemukan.");
    }
    if (staff?.propertyId && existing.property_id !== staff.propertyId) {
      throw new AppError(403, "Akses kamar lintas properti ditolak.");
    }

    const room = await tx.room.update({
      where: { id: roomId },
      data: { status_occupied: statusOccupied },
      include: { device: true },
    });

    if (room.device_id) {
      const prevShield =
        typeof room.device?.privacy_shield_status === "object" &&
        room.device.privacy_shield_status !== null
          ? room.device.privacy_shield_status
          : {};
      await tx.device.update({
        where: { id: room.device_id },
        data: {
          privacy_shield_status: {
            ...prevShield,
            vacantMode: !statusOccupied,
          },
        },
      });
    }

    await tx.auditLog.create({
      data: {
        actor_role: staff.role,
        action: statusOccupied ? "ROOM_MARKED_OCCUPIED" : "ROOM_VACANT_MODE_ENABLED",
        target_id: room.id,
        metadata: { room_number: room.room_number },
      },
    });

    return room;
  });

  sendToRoom(updatedRoom.id, "room_occupancy_updated", {
    roomId: updatedRoom.id,
    status_occupied: statusOccupied,
    vacantMode: !statusOccupied,
  });
  broadcastToStaff(
    "room_occupancy_updated",
    {
      roomId: updatedRoom.id,
      room_number: updatedRoom.room_number,
      status_occupied: statusOccupied,
    },
    updatedRoom.property_id
  );

  return updatedRoom;
}

function applyRoomControlCommand(prevState, { target, command, value }) {
  const nextState = { ...DEFAULT_ROOM_STATE, ...prevState };

  if (target === "ac") {
    if (command === "set_temp" && value !== undefined) {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new AppError(400, "Suhu AC tidak valid.");
      nextState.acTemp = Math.max(16, Math.min(30, Math.round(parsed)));
    } else if (command === "set_mode" && value) {
      nextState.acMode = String(value);
    }
  } else if (target === "lights") {
    if (command === "on") nextState.lightsOn = true;
    else if (command === "off" || command === "sleep_preset") nextState.lightsOn = false;
    else if (typeof value === "boolean") nextState.lightsOn = value;
  } else if (target === "curtains") {
    if (command === "open") nextState.curtainPos = 100;
    else if (command === "close") nextState.curtainPos = 0;
    else if (command === "set_pos" && value !== undefined) {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) throw new AppError(400, "Posisi tirai tidak valid.");
      nextState.curtainPos = Math.max(0, Math.min(100, Math.round(parsed)));
    }
  } else if (target === "dnd") {
    nextState.doNotDisturb = Boolean(value);
  }

  return nextState;
}

export async function executeRoomControl({ room_id, target, command, value, input_mode = "touch" }) {
  if (!room_id || !target || !command) {
    throw new AppError(400, "room_id, target, dan command wajib diisi.");
  }
  assertUuid(room_id, "room_id");

  const { updatedRoom, log } = await prisma.$transaction(async (tx) => {
    // Row-level lock prevents concurrent touch/voice/gesture commands from overwriting each other
    const rows = await tx.$queryRaw`
      SELECT id, property_id, room_state
      FROM rooms
      WHERE id = ${room_id}::uuid
      FOR UPDATE
    `;
    const room = rows[0];
    if (!room) {
      throw new AppError(404, "Kamar tidak ditemukan.");
    }

    const prevState =
      typeof room.room_state === "object" && room.room_state !== null
        ? room.room_state
        : DEFAULT_ROOM_STATE;

    const nextState = applyRoomControlCommand(prevState, { target, command, value });

    const updated = await tx.room.update({
      where: { id: room_id },
      data: { room_state: nextState },
    });

    const audit = await tx.auditLog.create({
      data: {
        actor_role: `guest_${input_mode}`,
        action: `ROOM_CONTROL_${String(target).toUpperCase()}_${String(command).toUpperCase()}`,
        target_id: room_id,
        metadata: { target, command, value, input_mode },
      },
    });

    return { updatedRoom: updated, log: audit };
  });

  sendToRoom(room_id, "room_state_updated", updatedRoom.room_state);
  broadcastToStaff(
    "room_state_updated",
    { roomId: room_id, room_state: updatedRoom.room_state },
    updatedRoom.property_id
  );

  return {
    ok: true,
    log_id: log.id,
    room_state: updatedRoom.room_state,
    executed: { target, command, value },
  };
}
