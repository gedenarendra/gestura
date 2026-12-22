import { Router } from "express";
import { requireStaffAuth, verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import {
  deployOtaUpdate,
  listDevicesByProperty,
  recordDeviceHeartbeat,
  rollbackOtaUpdate,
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

router.post(
  "/:id/ota",
  requireStaffAuth(["gestura_tech", "hotel_manager"]),
  asyncHandler(async (req, res) => {
    const updated = await deployOtaUpdate(req.params.id, {
      target_version: req.body?.target_version,
      release_notes: req.body?.release_notes,
      staff: req.staff,
    });
    res.json(updated);
  })
);

router.post(
  "/:id/ota/rollback",
  requireStaffAuth(["gestura_tech", "hotel_manager"]),
  asyncHandler(async (req, res) => {
    const updated = await rollbackOtaUpdate(req.params.id, { staff: req.staff });
    res.json(updated);
  })
);

export default router;
