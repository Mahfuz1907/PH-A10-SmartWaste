import jwt from "jsonwebtoken";

/**
 * Express auth middleware (ESM).
 *
 * `requireAuth` accepts either:
 *  1. `Authorization: Bearer <token>` — verified as a JWT with JWT_SECRET, or
 *  2. the Better Auth session cookie — verified by asking the Next.js server
 *     (same deployment) for the current session via /api/auth/get-session,
 *     forwarding the incoming Cookie header. This is how the active
 *     Better Auth login is honored by this separate Express server without
 *     sharing its internal session store.
 *
 * On success `req.user` is normalized to
 * `{ id, name, fullName, email, phone, role, ... }` with role lowercased
 * (missing roles default to "customer").
 */

const AUTH_VERIFIED = Symbol("authVerified");

function getBearerToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice("Bearer ".length).trim();
  return null;
}

function normalizeRole(role) {
  const normalized = typeof role === "string" ? role.toLowerCase() : "";
  if (normalized === "admin" || normalized === "operator") return normalized;
  return "customer";
}

function normalizeUser(user) {
  if (!user) return null;
  const id = user.id || user._id || user.sub;
  if (!id) return null;
  return {
    ...user,
    id: String(id),
    name: user.name || user.fullName || undefined,
    fullName: user.fullName || user.name || undefined,
    email: user.email || undefined,
    phone: user.phone || undefined,
    role: normalizeRole(user.role),
  };
}

function resolveAuthBaseUrl() {
  const deployedHost =
    process.env.NEXT_PUBLIC_VERCEL_URL ||
    process.env.VERCEL_PROJECT_PRODUCTION_URL ||
    process.env.VERCEL_URL;
  const deployedUrl = deployedHost
    ? `https://${deployedHost.replace(/^https?:\/\//, "").replace(/\/$/, "")}`
    : null;
  const configured =
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL;

  // On Vercel, always verify cookies against the deployed Next.js origin so
  // a stale localhost BETTER_AUTH_URL never sends /api/auth/get-session to
  // the wrong host.
  if (process.env.VERCEL && deployedUrl) return deployedUrl;
  if (configured) return configured.replace(/\/$/, "");
  if (deployedUrl) return deployedUrl;
  return "http://localhost:3000";
}

async function getSessionUserFromCookie(req) {
  const cookie = req.headers.cookie;
  if (!cookie) return null;

  try {
    const response = await fetch(`${resolveAuthBaseUrl()}/api/auth/get-session`, {
      headers: { cookie },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) return null;
    const session = await response.json().catch(() => null);
    return normalizeUser(session?.user);
  } catch {
    return null;
  }
}

function verifyBearerToken(req) {
  const token = getBearerToken(req);
  if (!token) return { present: false, user: null };
  if (!process.env.JWT_SECRET) return { present: true, user: null };
  try {
    return { present: true, user: normalizeUser(jwt.verify(token, process.env.JWT_SECRET)) };
  } catch {
    return { present: true, user: null };
  }
}

function isDeactivatedUser(user) {
  return Boolean(user && user.isActive === false);
}

function deactivatedResponse(res, user) {
  const message =
    user?.role === "operator"
      ? "Your operator account has been deactivated. Please contact an administrator."
      : "Your account has been deactivated. Please contact an administrator.";
  return res.status(403).json({ success: false, message });
}

export async function requireAuth(req, res, next) {
  if (req[AUTH_VERIFIED] && req.user) {
    if (isDeactivatedUser(req.user)) return deactivatedResponse(res, req.user);
    return next();
  }

  const bearer = verifyBearerToken(req);
  if (bearer.present) {
    if (!bearer.user) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized, token invalid or expired" });
    }
    if (isDeactivatedUser(bearer.user)) {
      return deactivatedResponse(res, bearer.user);
    }
    req.user = bearer.user;
    req[AUTH_VERIFIED] = true;
    return next();
  }

  const sessionUser = await getSessionUserFromCookie(req);
  if (sessionUser) {
    if (isDeactivatedUser(sessionUser)) {
      return deactivatedResponse(res, sessionUser);
    }
    req.user = sessionUser;
    req[AUTH_VERIFIED] = true;
    return next();
  }

  return res
    .status(401)
    .json({ success: false, message: "Not authorized, no token provided" });
}

/**
 * Role guard factory: `requireRole('admin')` or `requireRole('admin', 'operator')`.
 * Use after `requireAuth`.
 */
export function requireRole(...roles) {
  const allowedRoles = roles.map((role) => String(role).toLowerCase());
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return res
        .status(401)
        .json({ success: false, message: "Not authorized, no token provided" });
    }
    if (!allowedRoles.includes(String(req.user.role || "").toLowerCase())) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires role ${allowedRoles.join(" or ")}`,
      });
    }
    return next();
  };
}

/** Attaches `req.user` when a valid token/session is present, but never rejects the request. */
export async function optionalAuth(req, res, next) {
  if (req[AUTH_VERIFIED]) return next();

  const bearer = verifyBearerToken(req);
  if (bearer.present) {
    req.user =
      bearer.user && !isDeactivatedUser(bearer.user) ? bearer.user : undefined;
    req[AUTH_VERIFIED] = true;
    return next();
  }
  const sessionUser = await getSessionUserFromCookie(req);
  if (sessionUser && !isDeactivatedUser(sessionUser)) {
    req.user = sessionUser;
  }
  req[AUTH_VERIFIED] = true;
  return next();
}

export default requireAuth;
