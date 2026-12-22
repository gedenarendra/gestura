import prisma from "../../infra/prisma.js";
import { AppError, assertUuid } from "../../infra/middleware/errorHandler.js";
import { sendToRoom } from "../../infra/ws/hub.js";

export async function listMenuItems(propertyId) {
  return prisma.menuItem.findMany({
    where: { property_id: propertyId },
    orderBy: [{ category: "asc" }, { name: "asc" }],
  });
}

export async function createMenuItem(propertyId, body) {
  const {
    category,
    name,
    description,
    price_idr,
    is_umkm_partner = false,
    is_available = true,
  } = body;

  const parsedPrice = Number(price_idr);
  if (!category || !name || price_idr === undefined || price_idr === null || price_idr === "") {
    throw new AppError(400, "category, name, dan price_idr wajib diisi.");
  }
  if (!Number.isInteger(parsedPrice) || parsedPrice < 0) {
    throw new AppError(400, "price_idr harus berupa bilangan bulat non-negatif.");
  }

  return prisma.menuItem.create({
    data: {
      property_id: propertyId,
      category: String(category).trim(),
      name: String(name).trim(),
      description: description ? String(description) : null,
      price_idr: parsedPrice,
      is_umkm_partner: Boolean(is_umkm_partner),
      is_available: Boolean(is_available),
    },
  });
}

export async function updateMenuItem(itemId, propertyId, body) {
  assertUuid(itemId, "menu_item_id");

  const existing = await prisma.menuItem.findUnique({ where: { id: itemId } });
  if (!existing) {
    throw new AppError(404, "Menu tidak ditemukan.");
  }
  if (existing.property_id !== propertyId) {
    throw new AppError(403, "Akses menu lintas properti ditolak.");
  }

  const { category, name, description, price_idr, is_umkm_partner, is_available } = body;
  let nextPrice;
  if (price_idr !== undefined) {
    nextPrice = Number(price_idr);
    if (!Number.isInteger(nextPrice) || nextPrice < 0) {
      throw new AppError(400, "price_idr harus berupa bilangan bulat non-negatif.");
    }
  }

  return prisma.menuItem.update({
    where: { id: itemId },
    data: {
      ...(category !== undefined ? { category: String(category).trim() } : {}),
      ...(name !== undefined ? { name: String(name).trim() } : {}),
      ...(description !== undefined ? { description } : {}),
      ...(nextPrice !== undefined ? { price_idr: nextPrice } : {}),
      ...(is_umkm_partner !== undefined ? { is_umkm_partner: Boolean(is_umkm_partner) } : {}),
      ...(is_available !== undefined ? { is_available: Boolean(is_available) } : {}),
    },
  });
}

export async function deleteMenuItem(itemId, propertyId) {
  assertUuid(itemId, "menu_item_id");

  const existing = await prisma.menuItem.findUnique({ where: { id: itemId } });
  if (!existing) {
    throw new AppError(404, "Menu tidak ditemukan.");
  }
  if (existing.property_id !== propertyId) {
    throw new AppError(403, "Akses menu lintas properti ditolak.");
  }

  await prisma.menuItem.delete({ where: { id: itemId } });
  return { ok: true };
}

export async function updatePropertyTheme(propertyId, staffPropertyId, themeConfig) {
  assertUuid(propertyId, "property_id");
  if (propertyId !== staffPropertyId) {
    throw new AppError(403, "Akses tema lintas properti ditolak.");
  }
  if (!themeConfig || typeof themeConfig !== "object") {
    throw new AppError(400, "theme_config harus berupa objek JSON.");
  }

  const updated = await prisma.property.update({
    where: { id: propertyId },
    data: { theme_config: themeConfig },
  });

  const rooms = await prisma.room.findMany({
    where: { property_id: updated.id },
    select: { id: true },
  });
  for (const room of rooms) {
    sendToRoom(room.id, "theme_updated", themeConfig);
  }

  return updated;
}
