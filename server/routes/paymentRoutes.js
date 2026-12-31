const express = require('express');
const paymentController = require('../controllers/paymentController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

// SSLCommerz callback endpoints (no auth — verified via gateway/IPN in controller later)
router.post('/success', paymentController.handleSuccess);
router.post('/fail', paymentController.handleFail);
router.post('/cancel', paymentController.handleCancel);
router.post('/ipn', paymentController.handleIpn);

// Authenticated endpoints
router.post('/init', requireAuth, paymentController.initPayment);
router.get('/mine', requireAuth, paymentController.getMyPayments);
router.get('/:transactionId', requireAuth, paymentController.getPaymentByTransactionId);

module.exports = router;
