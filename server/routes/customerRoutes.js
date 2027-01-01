import { Router } from "express";
import {
  cancelCustomerRequest,
  createCustomerRequest,
  getCustomerOverview,
  getCustomerPayments,
  getCustomerProfile,
  getCustomerRequestById,
  getCustomerRequests,
  updateCustomerProfile,
} from "../controllers/customerController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// Customer-scoped endpoints require an authenticated customer session/token.
router.use(requireAuth, requireRole("customer"));

router.get("/overview", getCustomerOverview);
router.post("/requests", createCustomerRequest);
router.get("/requests", getCustomerRequests);
router.get("/requests/:id", getCustomerRequestById);
router.patch("/requests/:id/cancel", cancelCustomerRequest);
router.get("/payments", getCustomerPayments);
router.get("/profile", getCustomerProfile);
router.patch("/profile", updateCustomerProfile);

export default router;
