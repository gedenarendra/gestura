import { Router } from "express";
import { verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import { executeRoomControl } from "./rooms.service.js";

const router = Router();

router.post(
  "/",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const result = await executeRoomControl(req.body || {});
    res.status(201).json(result);
  })
);

export default router;
