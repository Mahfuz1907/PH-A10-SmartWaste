// Ownership guard (placeholder).
// TODO: load the target resource (e.g. a CollectionRequest) by id, then compare its
// owner id against `req.user`. Admins bypass the check.

/**
 * Returns true when `req.user` owns `resource` or is an admin.
 * @param {object} req - Express request with `req.user` set by requireAuth.
 * @param {object} resource - Loaded document; `owner` / `user` fields are checked.
 */
function isOwner(req, resource) {
  if (!req.user || !resource) return false;
  if (req.user.role === 'admin') return true;

  const ownerId = String(
    resource.owner?._id || resource.owner || resource.user?._id || resource.user || ''
  );
  const userId = String(req.user.id || req.user._id || '');

  return Boolean(ownerId) && ownerId === userId;
}

/**
 * Middleware factory: `requireOwnership(loadResource)` where `loadResource(req)`
 * returns the resource (or a Promise of it). Responds 404/403 when appropriate.
 */
function requireOwnership(loadResource) {
  return async function ownershipGuard(req, res, next) {
    try {
      const resource = await loadResource(req);
      if (!resource) {
        return res.status(404).json({ success: false, message: 'Resource not found' });
      }
      if (!isOwner(req, resource)) {
        return res.status(403).json({ success: false, message: 'Forbidden: you do not own this resource' });
      }
      req.resource = resource;
      return next();
    } catch (error) {
      return next(error);
    }
  };
}

module.exports = { isOwner, requireOwnership };
module.exports.default = requireOwnership;
