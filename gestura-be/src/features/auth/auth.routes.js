import { Router } from "express";
import { asyncHandler, createRateLimiter } from "../../infra/middleware/errorHandler.js";
import { loginStaff } from "./auth.service.js";

const router = Router();
const loginLimiter = createRateLimiter({ windowMs: 60_000, max: 20 });

router.post(
  "/login",
  loginLimiter,
  asyncHandler(async (req, res) => {
    const result = await loginStaff(req.body || {});
    res.json(result);
  })
);

export default router;
