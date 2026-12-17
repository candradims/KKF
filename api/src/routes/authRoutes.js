import express from "express";
import { createHash } from "node:crypto";
import { rateLimit } from "express-rate-limit";
import { AuthController } from "../controllers/AuthController.js";
import { authenticate } from "../middleware/auth.js";

const router = express.Router();
const limitOptions = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Terlalu banyak percobaan masuk. Coba lagi nanti." },
};
const limitByIp = rateLimit({ ...limitOptions, limit: 40 });
const limitByAccount = rateLimit({
  ...limitOptions,
  limit: 8,
  skipSuccessfulRequests: true,
  skip: (req) => typeof req.body?.email_user !== "string" || !req.body.email_user.trim(),
  keyGenerator: (req) => createHash("sha256").update(req.body.email_user.trim().toLowerCase()).digest("hex"),
});

// Public routes
router.post("/login", limitByIp, limitByAccount, AuthController.login);

// Protected routes
router.get("/profile", authenticate, AuthController.getProfile);

export default router;
