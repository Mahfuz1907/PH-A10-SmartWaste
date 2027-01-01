import { Router } from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  getCategoryById,
  updateCategory,
} from "../controllers/categoryController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

const adminOnly = [requireAuth, requireRole("admin")];

router.get("/", getCategories);
router.get("/:id", getCategoryById);
router.post("/", ...adminOnly, createCategory);
router.patch("/:id", ...adminOnly, updateCategory);
router.delete("/:id", ...adminOnly, deleteCategory);

export default router;
