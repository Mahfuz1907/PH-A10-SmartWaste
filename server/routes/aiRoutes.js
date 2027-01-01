import { Router } from "express";

import { chat, classifyWaste } from "../controllers/aiController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// Lightweight in-memory rate safety: 20 requests per 60 seconds per user/IP.
// (A shared store such as Redis would be needed for multi-instance limits.)
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 20;
const buckets = new Map();

function rateLimitAi(req, res, next) {
  const key = req.user?.id
    ? `user:${req.user.id}`
    : `ip:${req.ip || req.socket?.remoteAddress || "unknown"}`;
  const now = Date.now();

  if (buckets.size > 1000) {
    for (const [bucketKey, entry] of buckets) {
      if (now - entry.start > WINDOW_MS) buckets.delete(bucketKey);
    }
  }

  const entry = buckets.get(key);
  if (!entry || now - entry.start > WINDOW_MS) {
    buckets.set(key, { start: now, count: 1 });
    return next();
  }

  if (entry.count >= MAX_REQUESTS) {
    const retryAfter = Math.ceil((entry.start + WINDOW_MS - now) / 1000);
    res.set("Retry-After", String(retryAfter));
    return res.status(429).json({
      success: false,
      message: "Too many chat requests. Please wait a moment and try again.",
    });
  }

  entry.count += 1;
  return next();
}

// Both endpoints require an authenticated session; limits apply per user.
router.post("/chat", requireAuth, rateLimitAi, chat);
router.post("/classify-waste", requireAuth, rateLimitAi, classifyWaste);

export default router;
