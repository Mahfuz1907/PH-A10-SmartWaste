import { Router } from "express";
import { getAdminOverview } from "../controllers/adminController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Admin-only overview aggregates.
router.use(requireAuth, requireRole("admin"));

// Admin overview dashboard aggregates (mounted at /api/admin).
router.get("/overview", getAdminOverview);

export default router;
