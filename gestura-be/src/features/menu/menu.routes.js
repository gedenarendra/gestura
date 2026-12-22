import { Router } from "express";
import { requireStaffAuth } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import {
  createMenuItem,
  deleteMenuItem,
  listMenuItems,
  updateMenuItem,
  updatePropertyTheme,
} from "./menu.service.js";

const router = Router();

router.get(
  "/menu-items",
  requireStaffAuth(["hotel_manager", "kitchen_bar", "receptionist"]),
  asyncHandler(async (req, res) => {
    const items = await listMenuItems(req.staff.propertyId);
    res.json(items);
  })
);

router.post(
  "/menu-items",
  requireStaffAuth(["hotel_manager"]),
  asyncHandler(async (req, res) => {
    const item = await createMenuItem(req.staff.propertyId, req.body || {});
    res.status(201).json(item);
  })
);

router.patch(
  "/menu-items/:id",
  requireStaffAuth(["hotel_manager", "kitchen_bar"]),
  asyncHandler(async (req, res) => {
    const item = await updateMenuItem(req.params.id, req.staff.propertyId, req.body || {});
    res.json(item);
  })
);

router.delete(
  "/menu-items/:id",
  requireStaffAuth(["hotel_manager"]),
  asyncHandler(async (req, res) => {
    const result = await deleteMenuItem(req.params.id, req.staff.propertyId);
    res.json(result);
  })
);

router.patch(
  "/properties/:id/theme",
  requireStaffAuth(["hotel_manager"]),
  asyncHandler(async (req, res) => {
    const updated = await updatePropertyTheme(
      req.params.id,
      req.staff.propertyId,
      req.body?.theme_config
    );
    res.json(updated);
  })
);

export default router;
