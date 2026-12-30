import { Router } from "express";
import categoryRoutes from "./categoryRoutes.js";

const router = Router();

router.get("/health", (req, res) => {
  res.status(200).json({ status: "ok" });
});

router.use("/categories", categoryRoutes);

export default router;
