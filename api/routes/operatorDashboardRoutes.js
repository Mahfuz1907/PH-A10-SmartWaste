import { Router } from "express";
import {
  collectOperatorRequest,
  finalizeOperatorFee,
  getOperatorOverview,
  getOperatorRecycling,
  getOperatorRequestById,
  getOperatorRequests,
  getRecyclingCenters,
  saveOperatorRecycling,
  scheduleOperatorRequest,
} from "../controllers/operatorDashboardController.js";

const router = Router();

router.get("/overview", getOperatorOverview);
router.get("/requests", getOperatorRequests);
router.get("/requests/:id", getOperatorRequestById);
router.patch("/requests/:id/schedule", scheduleOperatorRequest);
router.patch("/requests/:id/collect", collectOperatorRequest);
router.post("/requests/:id/finalize-fee", finalizeOperatorFee);
router.get("/recycling", getOperatorRecycling);
router.post("/recycling", saveOperatorRecycling);
router.get("/recycling-centers", getRecyclingCenters);

export default router;
