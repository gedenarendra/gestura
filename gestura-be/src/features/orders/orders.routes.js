import { Router } from "express";
import { requireStaffAuth, verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import { createOrder, listOrders, updateOrderStatus } from "./orders.service.js";

const router = Router();

// Allow staff (scoped by propertyId) OR kiosk room (scoped by roomId)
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
    const orders = await listOrders({ roomId, status, staff: req.staff });
    res.json(orders);
  })
);

router.post(
  "/",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const order = await createOrder(req.body || {});
    res.status(201).json(order);
  })
);

router.patch(
  "/:id/status",
  requireStaffAuth(["kitchen_bar", "receptionist", "hotel_manager"]),
  asyncHandler(async (req, res) => {
    const order = await updateOrderStatus({
      orderId: req.params.id,
      status: req.body?.status,
      staff: req.staff,
    });
    res.json(order);
  })
);

export default router;
