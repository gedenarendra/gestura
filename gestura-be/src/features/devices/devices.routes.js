import { Router } from "express";
import { requireStaffAuth, verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import {
  listDevicesByProperty,
  recordDeviceHeartbeat,
  updatePrivacyShield,
} from "./devices.service.js";

const router = Router();

router.get(
  "/",
  requireStaffAuth(["gestura_tech", "hotel_manager"]),
  asyncHandler(async (req, res) => {
    const devices = await listDevicesByProperty(req.staff.propertyId);
    res.json(devices);
  })
);

router.post(
  "/:id/heartbeat",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const device = await recordDeviceHeartbeat(req.params.id, req.body || {});
    res.json(device);
  })
);

router.patch(
  "/:id/privacy-shield",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const updated = await updatePrivacyShield(req.params.id, req.body || {});
    res.json(updated);
  })
);

export default router;
