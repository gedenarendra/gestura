import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { broadcastToStaff, sendToRoom } from "../../infra/ws/hub.js";

const ALLOWED_INPUT_MODES = new Set(["touch", "gesture", "voice"]);
const VALID_STATUSES = new Set(["Baru", "Diproses", "Selesai"]);
const ALLOWED_TRANSITIONS = {
  Baru: new Set(["Baru", "Diproses", "Selesai"]),
  Diproses: new Set(["Diproses", "Selesai"]),
  Selesai: new Set(["Selesai"]),
};

const ORDER_INCLUDE = {
  room: { select: { id: true, room_number: true, property_id: true } },
  order_items: {
    include: {
      menu_item: {
        select: {
          id: true,
          name: true,
          category: true,
          price_idr: true,
          is_umkm_partner: true,
        },
      },
    },
  },
};

export async function listOrders({ roomId, status, staff }) {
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

  return prisma.order.findMany({
    where,
    include: ORDER_INCLUDE,
    orderBy: { created_at: "desc" },
    take: 100,
  });
}

export async function createOrder({ room_id, items, input_mode = "touch" }) {
  if (!room_id || !Array.isArray(items) || items.length === 0) {
    throw new AppError(400, "room_id dan items wajib diisi.");
  }
  assertUuid(room_id, "room_id");

  const normalizedMode = ALLOWED_INPUT_MODES.has(input_mode) ? input_mode : "touch";
  const room = await prisma.room.findUnique({
    where: { id: room_id },
    select: { id: true, property_id: true },
  });
  if (!room) {
    throw new AppError(404, "Kamar tidak ditemukan.");
  }

  const menuIds = items.map((i) => i.menu_item_id);
  for (const id of menuIds) {
    assertUuid(id, "menu_item_id");
  }

  const dbMenuItems = await prisma.menuItem.findMany({
    where: { id: { in: menuIds } },
  });
  const menuMap = new Map(dbMenuItems.map((m) => [m.id, m]));

  let totalAmount = 0;
  const orderItemsData = [];

  for (const item of items) {
    const qty = Number(item.quantity ?? 1);
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) {
      throw new AppError(400, "Quantity item harus bilangan bulat antara 1 dan 99.");
    }
    const dbMenu = menuMap.get(item.menu_item_id);
    if (!dbMenu) {
      throw new AppError(400, `Menu ${item.menu_item_id} tidak ditemukan.`);
    }
    if (dbMenu.property_id !== room.property_id) {
      throw new AppError(403, `Menu ${dbMenu.name} bukan milik properti kamar ini.`);
    }
    if (!dbMenu.is_available) {
      throw new AppError(400, `Menu ${dbMenu.name} sedang tidak tersedia.`);
    }
    totalAmount += dbMenu.price_idr * qty;
    orderItemsData.push({
      menu_item_id: dbMenu.id,
      quantity: qty,
      notes: item.notes ? String(item.notes) : null,
    });
  }

  const order = await prisma.order.create({
    data: {
      room_id,
      total_amount: totalAmount,
      status: "Baru",
      input_mode: normalizedMode,
      order_items: { create: orderItemsData },
    },
    include: ORDER_INCLUDE,
  });

  broadcastToStaff("new_order", order, room.property_id);
  sendToRoom(room_id, "order_created", order);

  return order;
}

export async function updateOrderStatus({ orderId, status, staff }) {
  assertUuid(orderId, "order_id");
  if (!VALID_STATUSES.has(status)) {
    throw new AppError(400, "Status harus Baru, Diproses, atau Selesai.");
  }

  const order = await prisma.$transaction(async (tx) => {
    const existing = await tx.order.findUnique({
      where: { id: orderId },
      include: { room: { select: { property_id: true, room_number: true } } },
    });
    if (!existing) {
      throw new AppError(404, "Pesanan tidak ditemukan.");
    }
    if (staff?.propertyId && existing.room.property_id !== staff.propertyId) {
      throw new AppError(403, "Akses pesanan lintas properti ditolak.");
    }

    const allowedNext = ALLOWED_TRANSITIONS[existing.status] || VALID_STATUSES;
    if (!allowedNext.has(status)) {
      throw new AppError(
        409,
        `Transisi status dari '${existing.status}' ke '${status}' tidak diizinkan.`
      );
    }

    const updated = await tx.order.update({
      where: { id: orderId },
      data: { status },
      include: ORDER_INCLUDE,
    });

    await tx.auditLog.create({
      data: {
        actor_role: staff.role,
        action: `ORDER_STATUS_${status.toUpperCase()}`,
        target_id: updated.id,
        metadata: { room_number: updated.room.room_number },
      },
    });

    return updated;
  });

  sendToRoom(order.room_id, "order_status_updated", order);
  broadcastToStaff("order_status_updated", order, order.room.property_id);

  return order;
}
