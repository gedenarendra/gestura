import { Router } from "express";
import { requireStaffAuth } from "../../infra/middleware/auth.js";
import { asyncHandler } from "../../infra/middleware/errorHandler.js";
import { getAnalyticsSummary } from "./analytics.service.js";

const router = Router();

router.get(
  "/summary",
  requireStaffAuth(["hotel_manager", "receptionist", "gestura_tech"]),
  asyncHandler(async (req, res) => {
    const summary = await getAnalyticsSummary(req.staff.propertyId);
    res.json(summary);
  })
);

export default router;
