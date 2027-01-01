import { Router } from "express";
import {
  createOperator,
  deleteOperator,
  getOperatorById,
  getOperators,
  updateOperator,
} from "../controllers/operatorController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Admin-only: operator account management (incl. creation) requires an
// authenticated admin session/token.
router.use(requireAuth, requireRole("admin"));

router.get("/", getOperators);
router.get("/:id", getOperatorById);
router.post("/", createOperator);
router.patch("/:id", updateOperator);
router.delete("/:id", deleteOperator);

export default router;
