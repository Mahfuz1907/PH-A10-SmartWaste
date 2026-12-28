const express = require('express');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// NOTE: Auth is provided by Better Auth on the frontend (see src/lib/auth-client.ts).
// These Express endpoints are scaffold placeholders for issuing/verifying JWTs for API calls.

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Auth endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

router.post('/register', notImplemented);
router.post('/login', notImplemented);
router.post('/logout', notImplemented);
router.get('/me', requireAuth, notImplemented);

module.exports = router;
