import bcrypt from "bcryptjs";
import prisma from "../../infra/prisma.js";
import { signStaffToken } from "../../infra/middleware/auth.js";
import { AppError } from "../../infra/middleware/errorHandler.js";

export async function loginStaff({ username, password }) {
  if (!username || !password) {
    throw new AppError(400, "Username dan password wajib diisi.");
  }

  const user = await prisma.staffUser.findUnique({
    where: { username },
    include: { property: true },
  });
  if (!user) {
    throw new AppError(401, "Username atau password salah.");
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    throw new AppError(401, "Username atau password salah.");
  }

  const token = signStaffToken(user);
  return {
    token,
    user: {
      id: user.id,
      username: user.username,
      full_name: user.full_name,
      role: user.role,
      property_id: user.property_id,
      property_name: user.property.name,
    },
  };
}
