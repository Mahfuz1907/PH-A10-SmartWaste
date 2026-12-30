import { Router } from "express";
import {
  createOperator,
  deleteOperator,
  getOperatorById,
  getOperators,
  updateOperator,
} from "../controllers/operatorController.js";

const router = Router();

router.get("/", getOperators);
router.get("/:id", getOperatorById);
// TODO: once JWT auth is wired, enforce `requireAuth + requireRole("admin")`
// here so only Admin can create Operator accounts:
// router.post("/", requireAuth, requireRole("admin"), createOperator);
router.post("/", createOperator);
router.patch("/:id", updateOperator);
router.delete("/:id", deleteOperator);

export default router;
