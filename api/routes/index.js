import { Router } from "express";
import areaRoutes from "./areaRoutes.js";
import categoryRoutes from "./categoryRoutes.js";
import operatorRoutes from "./operatorRoutes.js";
import requestRoutes from "./requestRoutes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

router.use("/areas", areaRoutes);
router.use("/categories", categoryRoutes);
router.use("/operators", operatorRoutes);
router.use("/requests", requestRoutes);

export default router;
