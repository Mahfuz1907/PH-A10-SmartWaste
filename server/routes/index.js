import { Router } from "express";
import { requireAuth, requireRole } from "../middleware/auth.js";
import adminRoutes from "./adminRoutes.js";
import aiRoutes from "./aiRoutes.js";
import areaRoutes from "./areaRoutes.js";
import categoryRoutes from "./categoryRoutes.js";
import customerRoutes from "./customerRoutes.js";
import operatorDashboardRoutes from "./operatorDashboardRoutes.js";
import notificationRoutes from "./notificationRoutes.js";
import operatorRoutes from "./operatorRoutes.js";
import paymentRoutes from "./paymentRoutes.js";
import requestRoutes from "./requestRoutes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

// Public read-only routes (mutations are guarded by adminOnly inside each router).
router.use("/areas", areaRoutes);
router.use("/categories", categoryRoutes);

// Role-scoped protected routes (guards are also memoized in middleware/auth.js).
router.use("/admin", requireAuth, requireRole("admin"), adminRoutes);
router.use("/operators", requireAuth, requireRole("admin"), operatorRoutes);
router.use("/requests", requireAuth, requireRole("admin"), requestRoutes);
router.use("/payments", paymentRoutes);
router.use("/notifications", notificationRoutes);
router.use("/ai", aiRoutes);
router.use("/customer", requireAuth, requireRole("customer"), customerRoutes);
router.use("/operator", requireAuth, requireRole("operator"), operatorDashboardRoutes);

export default router;
