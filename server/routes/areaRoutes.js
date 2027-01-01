import { Router } from "express";
import {
  createArea,
  deleteArea,
  getAreaById,
  getAreas,
  updateArea,
} from "../controllers/areaController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

const adminOnly = [requireAuth, requireRole("admin")];

router.get("/", getAreas);
router.get("/:id", getAreaById);
router.post("/", ...adminOnly, createArea);
router.patch("/:id", ...adminOnly, updateArea);
router.delete("/:id", ...adminOnly, deleteArea);

export default router;
