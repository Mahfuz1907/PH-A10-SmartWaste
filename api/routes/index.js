import { Router } from "express";
import adminRoutes from "./adminRoutes.js";
import areaRoutes from "./areaRoutes.js";
import categoryRoutes from "./categoryRoutes.js";
import customerRoutes from "./customerRoutes.js";
import operatorDashboardRoutes from "./operatorDashboardRoutes.js";
import operatorRoutes from "./operatorRoutes.js";
import requestRoutes from "./requestRoutes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

router.use("/admin", adminRoutes);
router.use("/areas", areaRoutes);
router.use("/categories", categoryRoutes);
router.use("/customer", customerRoutes);
router.use("/operator", operatorDashboardRoutes);
router.use("/operators", operatorRoutes);
router.use("/requests", requestRoutes);

export default router;
