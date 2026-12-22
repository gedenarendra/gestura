export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function assertUuid(value, label = "ID") {
  if (typeof value !== "string" || !UUID_REGEX.test(value)) {
    throw new AppError(400, `${label} tidak valid.`);
  }
}

export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/**
 * Simple in-memory sliding-window rate limiter for auth endpoints.
 */
export function createRateLimiter({ windowMs = 60_000, max = 20 } = {}) {
  const hits = new Map();

  setInterval(() => {
    const now = Date.now();
    for (const [k, list] of hits.entries()) {
      const fresh = list.filter((t) => now - t < windowMs);
      if (fresh.length === 0) {
        hits.delete(k);
      } else {
        hits.set(k, fresh);
      }
    }
  }, Math.max(windowMs, 60_000)).unref();

  return (req, res, next) => {
    const key = req.ip || req.socket?.remoteAddress || "unknown";
    const now = Date.now();
    const timestamps = (hits.get(key) || []).filter((t) => now - t < windowMs);

    if (timestamps.length >= max) {
      return res.status(429).json({
        error: "Terlalu banyak percobaan. Silakan tunggu sebentar.",
      });
    }

    timestamps.push(now);
    hits.set(key, timestamps);
    return next();
  };
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return res.status(400).json({ error: "Format JSON request tidak valid." });
  }

  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  if (err?.code === "P2025") {
    return res.status(404).json({ error: "Data tidak ditemukan." });
  }

  if (err?.code === "P2002") {
    return res.status(409).json({ error: "Data sudah ada (konflik unik)." });
  }

  console.error("[gestura-be error]", err);
  const message =
    process.env.NODE_ENV === "production"
      ? "Terjadi kesalahan internal server."
      : err?.message || "Terjadi kesalahan internal server.";

  return res.status(500).json({ error: message });
}
