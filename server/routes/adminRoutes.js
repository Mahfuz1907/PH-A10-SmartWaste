import { Router } from "express";
import { getAdminOverview } from "../controllers/adminController.js";

const router = Router();

// Admin overview dashboard aggregates (mounted at /api/admin).
router.get("/overview", getAdminOverview);

export default router;
