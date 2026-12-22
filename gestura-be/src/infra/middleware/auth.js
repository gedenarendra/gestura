import jwt from "jsonwebtoken";

const isProd = process.env.NODE_ENV === "production";

const JWT_SECRET =
  process.env.JWT_SECRET ||
  (isProd ? null : "gestura-dev-jwt-secret-change-in-production");
const DEVICE_JWT_SECRET =
  process.env.DEVICE_JWT_SECRET ||
  (isProd ? null : "gestura-dev-device-secret-change-in-production");

if (isProd && (!JWT_SECRET || !DEVICE_JWT_SECRET)) {
  throw new Error(
    "JWT_SECRET and DEVICE_JWT_SECRET must be set when NODE_ENV=production."
  );
}

export function signStaffToken(user) {
  return jwt.sign(
    {
      userId: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
      propertyId: user.property_id,
    },
    JWT_SECRET,
    { expiresIn: "24h" }
  );
}

export function verifyStaffJwt(token) {
  return jwt.verify(token, JWT_SECRET);
}

export function verifyDeviceJwt(token) {
  return jwt.verify(token, DEVICE_JWT_SECRET);
}

export function requireStaffAuth(allowedRoles = []) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ error: "Token autentikasi staf diperlukan." });
    }

    try {
      const payload = verifyStaffJwt(token);
      if (allowedRoles.length > 0 && !allowedRoles.includes(payload.role)) {
        return res.status(403).json({
          error: `Akses ditolak untuk peran '${payload.role}'.`,
        });
      }
      req.staff = payload;
      return next();
    } catch {
      return res.status(401).json({ error: "Token staf tidak valid atau kedaluwarsa." });
    }
  };
}

/**
 * Verifies per-room device token (or staff token) if provided.
 * In non-production with ALLOW_UNAUTHENTICATED_LOCAL_DEVICE !== "false",
 * allows local/kiosk requests without a token.
 */
export function verifyDeviceOrLocal(req, res, next) {
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;

  if (token) {
    try {
      const payload = verifyDeviceJwt(token);
      const isDeviceRoute = req.baseUrl?.endsWith("/devices");
      if (isDeviceRoute) {
        if (payload.deviceId && req.params?.id && payload.deviceId !== req.params.id) {
          return res.status(403).json({ error: "Token perangkat tidak cocok dengan device target." });
        }
      } else {
        const targetRoomId = req.params?.id || req.body?.room_id || req.query?.roomId;
        if (payload.roomId && targetRoomId && payload.roomId !== targetRoomId) {
          return res.status(403).json({ error: "Token perangkat tidak cocok dengan kamar target." });
        }
      }
      req.deviceAuth = payload;
      return next();
    } catch {
      try {
        req.staff = verifyStaffJwt(token);
        return next();
      } catch {
        return res.status(401).json({ error: "Token perangkat tidak valid." });
      }
    }
  }

  const allowUnauth =
    !isProd && process.env.ALLOW_UNAUTHENTICATED_LOCAL_DEVICE !== "false";

  if (!allowUnauth) {
    return res.status(401).json({ error: "Token perangkat diperlukan." });
  }

  return next();
}
