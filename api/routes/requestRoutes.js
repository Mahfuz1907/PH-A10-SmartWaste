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

const router = Router();

router.get("/", getRequests);
router.get("/:id", getRequestById);
router.post("/", createRequest);
router.patch("/:id/approve", approveAndAssign);
router.patch("/:id/reassign", reassignOperator);
router.patch("/:id/reject", rejectRequest);
router.delete("/:id", deleteRequest);

export default router;
