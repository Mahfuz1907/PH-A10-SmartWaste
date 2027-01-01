/**
 * Ownership guard helpers (ESM).
 * Verifies that `req.user` owns (or is assigned to) a loaded resource,
 * allowing admins to bypass the check.
 */

function extractRefId(value) {
  if (!value) return "";
  if (typeof value === "object") return String(value._id || value.id || "");
  return String(value);
}

/**
 * Returns true when `req.user` owns/is assigned to `resource`, or is an admin.
 * Checks `owner`, `user`, `customer`, and (for operators) `operator` fields.
 *
 * @param {object} req - Express request with `req.user` set by requireAuth.
 * @param {object} resource - Loaded document.
 */
export function isOwner(req, resource) {
  if (!req.user || !resource) return false;
  if (req.user.role === "admin") return true;

  const userId = extractRefId(req.user.id || req.user._id);
  if (!userId) return false;

  const ownerId =
    extractRefId(resource.owner) ||
    extractRefId(resource.user) ||
    extractRefId(resource.customer);

  if (ownerId && ownerId === userId) return true;

  if (req.user.role === "operator") {
    const operatorId = extractRefId(resource.operator);
    if (operatorId && operatorId === userId) return true;
  }

  return false;
}

/**
 * Middleware factory: `requireOwnership(loadResource)` where `loadResource(req)`
 * returns the resource (or a Promise of it). Responds 404/403 when appropriate.
 */
export function requireOwnership(loadResource) {
  return async function ownershipGuard(req, res, next) {
    try {
      const resource = await loadResource(req);
      if (!resource) {
        return res
          .status(404)
          .json({ success: false, message: "Resource not found" });
      }
      if (!isOwner(req, resource)) {
        return res.status(403).json({
          success: false,
          message: "Forbidden: you do not have access to this resource",
        });
      }
      req.resource = resource;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

export default requireOwnership;
