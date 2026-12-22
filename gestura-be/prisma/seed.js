import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import dotenv from "dotenv";

dotenv.config();

const prisma = new PrismaClient();

const PROPERTY_ID = "11111111-1111-4111-8111-111111111111";
const DEVICE_101_ID = "22222222-2222-4222-8222-222222222101";
const DEVICE_102_ID = "22222222-2222-4222-8222-222222222102";
const ROOM_101_ID = "33333333-3333-4333-8333-333333333101";
const ROOM_102_ID = "33333333-3333-4333-8333-333333333102";

async function main() {
  console.log("Seeding Gestura database...");

  await prisma.property.upsert({
    where: { id: PROPERTY_ID },
    update: {},
    create: {
      id: PROPERTY_ID,
      name: "Ubud Sanctuary Villas",
      address: "Jl. Raya Sanggingan, Ubud, Gianyar, Bali",
      theme_config: {
        brandName: "Gestura × Ubud Sanctuary",
        defaultTheme: "teal", // "teal" | "navy"
        primaryColor: "#185752",
        accentColor: "#D4AF37",
        defaultLanguage: "id",
      },
    },
  });

  await prisma.device.upsert({
    where: { id: DEVICE_101_ID },
    update: {},
    create: {
      id: DEVICE_101_ID,
      serial_number: "GSTR-PI4-UBD-101",
      firmware_version: "1.0.0-mvp",
      last_heartbeat: new Date(),
      privacy_shield_status: {
        shutterClosed: false,
        micMuted: false,
        vacantMode: false,
        temperatureC: 24.5,
      },
    },
  });

  await prisma.device.upsert({
    where: { id: DEVICE_102_ID },
    update: {},
    create: {
      id: DEVICE_102_ID,
      serial_number: "GSTR-PI4-UBD-102",
      firmware_version: "1.0.0-mvp",
      last_heartbeat: new Date(Date.now() - 45_000),
      privacy_shield_status: {
        shutterClosed: true,
        micMuted: true,
        vacantMode: true,
        temperatureC: 26.0,
      },
    },
  });

  await prisma.room.upsert({
    where: { id: ROOM_101_ID },
    update: {},
    create: {
      id: ROOM_101_ID,
      property_id: PROPERTY_ID,
      room_number: "Villa 101",
      status_occupied: true,
      device_id: DEVICE_101_ID,
    },
  });

  await prisma.room.upsert({
    where: { id: ROOM_102_ID },
    update: {},
    create: {
      id: ROOM_102_ID,
      property_id: PROPERTY_ID,
      room_number: "Villa 102",
      status_occupied: false,
      device_id: DEVICE_102_ID,
    },
  });

  const menuItems = [
    {
      id: "44444444-4444-4444-8444-444444444001",
      property_id: PROPERTY_ID,
      category: "Morning Energize",
      name: "Nasi Goreng Bali",
      description: "Telur, sate lilit ayam & sambal matah terpisah",
      price_idr: 85000,
      is_umkm_partner: false,
      is_available: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444002",
      property_id: PROPERTY_ID,
      category: "Morning Energize",
      name: "Jus Jeruk Kintamani Segar",
      description: "250 ml peras dingin tanpa tambahan gula",
      price_idr: 30000,
      is_umkm_partner: true,
      is_available: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444003",
      property_id: PROPERTY_ID,
      category: "Afternoon Bites",
      name: "Bebek Crispy Ubud (UMKM)",
      description: "Bebek goreng rempah khas mitra kuliner Ubud",
      price_idr: 145000,
      is_umkm_partner: true,
      is_available: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444004",
      property_id: PROPERTY_ID,
      category: "Spa & Wellness",
      name: "Balinese Aromatherapy Massage 60m",
      description: "Pijat relaksasi minyak esensial cempaka di vila",
      price_idr: 350000,
      is_umkm_partner: false,
      is_available: true,
    },
    {
      id: "44444444-4444-4444-8444-444444444005",
      property_id: PROPERTY_ID,
      category: "Local Tour (UMKM)",
      name: "Tur Sepeda Sawah Tegallalang",
      description: "Pemandu lokal & sarapan kopi luwak Bali (3 jam)",
      price_idr: 450000,
      is_umkm_partner: true,
      is_available: true,
    },
  ];

  for (const item of menuItems) {
    await prisma.menuItem.upsert({
      where: { id: item.id },
      update: {},
      create: item,
    });
  }

  const passwordHash = await bcrypt.hash("gestura123", 10);
  const staffAccounts = [
    {
      username: "dapur",
      full_name: "Chef Made (Dapur/Bar)",
      role: "kitchen_bar",
    },
    {
      username: "resepsionis",
      full_name: "Putu Ayu (Resepsionis)",
      role: "receptionist",
    },
    {
      username: "manajer",
      full_name: "Pak Komang (Manajer Vila)",
      role: "hotel_manager",
    },
    {
      username: "teknisi",
      full_name: "Tim Teknis Gestura",
      role: "gestura_tech",
    },
  ];

  for (const acc of staffAccounts) {
    await prisma.staffUser.upsert({
      where: { username: acc.username },
      update: {},
      create: {
        property_id: PROPERTY_ID,
        username: acc.username,
        password_hash: passwordHash,
        full_name: acc.full_name,
        role: acc.role,
      },
    });
  }

  const deviceSecret =
    process.env.DEVICE_JWT_SECRET || "gestura-dev-device-secret-change-in-production";
  const room101Token = jwt.sign(
    { roomId: ROOM_101_ID, deviceId: DEVICE_101_ID, propertyId: PROPERTY_ID, type: "device" },
    deviceSecret
  );

  console.log("Seed complete!");
  console.log("Default Room 101 ID:", ROOM_101_ID);
  console.log("Demo Device Token (Villa 101):", room101Token);
  console.log("Demo Staff Passwords: 'gestura123' (usernames: dapur, resepsionis, manajer, teknisi)");
}

main()
  .catch((err) => {
    console.error("Seed error:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
