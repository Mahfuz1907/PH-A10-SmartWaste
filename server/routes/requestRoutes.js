import { Router } from "express";
import {
  approveAndAssign,
  createRequest,
  deleteRequest,
  getRequestById,
  getRequests,
  reassignOperator,
  rejectRequest,
} from "../controllers/requestController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// All mounted request routes are admin-facing (list/approve/reassign/...).
router.use(requireAuth, requireRole("admin"));

router.get("/", getRequests);
router.get("/:id", getRequestById);
router.post("/", createRequest);
router.patch("/:id/approve", approveAndAssign);
router.patch("/:id/reassign", reassignOperator);
router.patch("/:id/reject", rejectRequest);
router.delete("/:id", deleteRequest);

export default router;
