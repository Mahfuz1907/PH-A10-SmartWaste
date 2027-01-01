import { Router } from "express";
import {
  getMyPayments,
  getPaymentByTransactionId,
  handleCancel,
  handleFail,
  handleIpn,
  handleSuccess,
  initPayment,
} from "../controllers/paymentController.js";
import { requireAuth, requireRole } from "../middleware/auth.js";

const router = Router();

// SSLCommerz browser/IPN callbacks (public — verified server-side in the
// controller via the gateway validation API before anything is marked PAID).
router.post("/success", handleSuccess);
router.post("/fail", handleFail);
router.post("/cancel", handleCancel);
router.post("/ipn", handleIpn);

// Authenticated customer payment endpoints.
router.post("/init", requireAuth, requireRole("customer"), initPayment);
router.post("/initiate", requireAuth, requireRole("customer"), initPayment);
router.get("/mine", requireAuth, requireRole("customer"), getMyPayments);
router.get(
  "/:transactionId",
  requireAuth,
  requireRole("customer"),
  getPaymentByTransactionId
);

export default router;
