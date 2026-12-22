import { Router } from "express";
import { requireStaffAuth, verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import {
  createServiceRequest,
  listServiceRequests,
  updateServiceRequestStatus,
} from "./serviceRequests.service.js";

const router = Router();

router.get(
  "/",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const { status } = req.query;
    const roomId = req.staff
      ? req.query.roomId
      : req.deviceAuth?.roomId || req.query.roomId;
    if (!req.staff && !roomId) {
      return res.status(400).json({ error: "roomId wajib diisi untuk akses perangkat." });
    }
    const requests = await listServiceRequests({ roomId, status, staff: req.staff });
    res.json(requests);
  })
);

router.post(
  "/",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const request = await createServiceRequest(req.body || {});
    res.status(201).json(request);
  })
);

router.patch(
  "/:id/status",
  requireStaffAuth(["receptionist", "hotel_manager", "kitchen_bar"]),
  asyncHandler(async (req, res) => {
    const updated = await updateServiceRequestStatus({
      requestId: req.params.id,
      status: req.body?.status,
      staff: req.staff,
    });
    res.json(updated);
  })
);

export default router;
