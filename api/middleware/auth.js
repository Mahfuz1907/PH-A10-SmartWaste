const jwt = require('jsonwebtoken');

function getTokenFromRequest(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) return header.slice('Bearer '.length).trim();
  return null;
}

/**
 * Verify the JWT sent by the frontend (`Authorization: Bearer <token>`).
 * Attaches the decoded payload to `req.user`. Returns 401 when missing/invalid.
 */
function requireAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({ success: false, message: 'JWT_SECRET is not configured' });
  }

  try {
    req.user = jwt.verify(token, process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return res.status(401).json({ success: false, message: 'Not authorized, token invalid or expired' });
  }
}

/**
 * Role guard factory: `requireRole('admin')` or `requireRole('admin', 'operator')`.
 * Use after `requireAuth`.
 */
function requireRole(...roles) {
  return function roleGuard(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Not authorized, no token provided' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Forbidden: requires role ${roles.join(' or ')}`,
      });
    }
    return next();
  };
}

/** Attaches `req.user` when a valid token is present, but never rejects the request. */
function optionalAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  if (token && process.env.JWT_SECRET) {
    try {
      req.user = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      req.user = undefined;
    }
  }
  return next();
}

module.exports = { requireAuth, requireRole, optionalAuth };
module.exports.default = requireAuth;
