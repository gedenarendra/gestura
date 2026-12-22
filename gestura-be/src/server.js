import http from "node:http";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { attachWebSocketHub } from "./infra/ws/hub.js";
import { errorHandler } from "./infra/middleware/errorHandler.js";
import authRouter from "./features/auth/auth.routes.js";
import roomsRouter from "./features/rooms/rooms.routes.js";
import roomControlRouter from "./features/rooms/roomControl.routes.js";
import ordersRouter from "./features/orders/orders.routes.js";
import serviceRequestsRouter from "./features/service-requests/serviceRequests.routes.js";
import devicesRouter from "./features/devices/devices.routes.js";
import menuRouter from "./features/menu/menu.routes.js";
import analyticsRouter from "./features/analytics/analytics.routes.js";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 4000;
const corsOrigins = (
  process.env.CORS_ORIGINS || "http://localhost:5000,http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((s) => s.trim());

app.use(helmet());
app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "gestura-be", timestamp: new Date().toISOString() });
});

app.use("/api/v1/auth", authRouter);
app.use("/api/v1/rooms", roomsRouter);
app.use("/api/v1/room-control", roomControlRouter);
app.use("/api/v1/orders", ordersRouter);
app.use("/api/v1/service-requests", serviceRequestsRouter);
app.use("/api/v1/devices", devicesRouter);
app.use("/api/v1/analytics", analyticsRouter);
app.use("/api/v1", menuRouter);

app.use(errorHandler);

const server = http.createServer(app);
attachWebSocketHub(server);

server.listen(PORT, () => {
  console.log(`Gestura Backend running on http://localhost:${PORT}`);
  console.log(`WebSocket endpoint: ws://localhost:${PORT}/ws/staff-dashboard`);
});
