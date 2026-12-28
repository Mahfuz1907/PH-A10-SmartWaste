const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const operatorController = require('../controllers/operatorController');
const areaController = require('../controllers/areaController');
const requestController = require('../controllers/requestController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Everything under /api/admin requires an authenticated admin.
router.use(requireAuth, requireRole('admin'));

// Analytics
router.get('/analytics/overview', analyticsController.getOverview);
router.get('/analytics/requests', analyticsController.getRequestStats);
router.get('/analytics/revenue', analyticsController.getRevenueStats);
router.get('/dashboard/stats', analyticsController.getOverview);

// Operators
router.get('/operators', operatorController.getOperators);
router.get('/operators/:id', operatorController.getOperatorById);
router.patch('/operators/:id/status', operatorController.updateOperatorStatus);

// Areas
router.get('/areas', areaController.getAreas);
router.get('/areas/:id', areaController.getAreaById);
router.post('/areas', areaController.createArea);
router.put('/areas/:id', areaController.updateArea);
router.delete('/areas/:id', areaController.deleteArea);

// All collection requests (admin view)
router.get('/requests', requestController.getRequests);
router.get('/requests/:id', requestController.getRequestById);

module.exports = router;
