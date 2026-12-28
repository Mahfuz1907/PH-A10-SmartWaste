const express = require('express');
const requestController = require('../controllers/requestController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// All collection-request endpoints require authentication.
// TODO: scope results per role (customer = own requests, operator = assigned, admin = all)
// and apply middleware/ownership.js on /:id routes once controllers are implemented.

router.get('/', requireAuth, requestController.getRequests);
router.post('/', requireAuth, requireRole('customer'), requestController.createRequest);
router.get('/:id', requireAuth, requestController.getRequestById);
router.patch('/:id/status', requireAuth, requestController.updateRequestStatus);
router.patch('/:id/assign-operator', requireAuth, requireRole('admin'), requestController.assignOperator);
router.patch('/:id/cancel', requireAuth, requestController.cancelRequest);

module.exports = router;
