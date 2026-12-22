import { Router } from "express";
import { requireStaffAuth, verifyDeviceOrLocal } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import {
  getRoomConfig,
  getRoomMenu,
  listRoomsByProperty,
  updateRoomOccupancy,
} from "./rooms.service.js";

const router = Router();

router.get(
  "/",
  requireStaffAuth(["receptionist", "hotel_manager", "gestura_tech", "kitchen_bar"]),
  asyncHandler(async (req, res) => {
    const rooms = await listRoomsByProperty(req.staff.propertyId);
    res.json(rooms);
  })
);

router.get(
  "/:id/config",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const config = await getRoomConfig(req.params.id);
    res.json(config);
  })
);

router.get(
  "/:id/menu",
  verifyDeviceOrLocal,
  asyncHandler(async (req, res) => {
    const menu = await getRoomMenu(req.params.id);
    res.json(menu);
  })
);

router.patch(
  "/:id/occupancy",
  requireStaffAuth(["receptionist", "hotel_manager"]),
  asyncHandler(async (req, res) => {
    const room = await updateRoomOccupancy({
      roomId: req.params.id,
      statusOccupied: req.body?.status_occupied,
      staff: req.staff,
    });
    res.json(room);
  })
);

export default router;
