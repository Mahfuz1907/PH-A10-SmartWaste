import { Router } from "express";
import {
  createArea,
  deleteArea,
  getAreaById,
  getAreas,
  updateArea,
} from "../controllers/areaController.js";

const router = Router();

router.get("/", getAreas);
router.get("/:id", getAreaById);
router.post("/", createArea);
router.patch("/:id", updateArea);
router.delete("/:id", deleteArea);

export default router;
