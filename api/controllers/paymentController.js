// Payment controller (SSLCommerz) — placeholder handlers (business logic comes later).

function notImplemented(req, res) {
  return res.status(501).json({
    success: false,
    message: 'Payment endpoint not implemented yet',
    endpoint: `${req.method} ${req.originalUrl}`,
  });
}

const initPayment = notImplemented;
const handleSuccess = notImplemented;
const handleFail = notImplemented;
const handleCancel = notImplemented;
const handleIpn = notImplemented;
const getPaymentByTransactionId = notImplemented;
const getMyPayments = notImplemented;

module.exports = {
  initPayment,
  handleSuccess,
  handleFail,
  handleCancel,
  handleIpn,
  getPaymentByTransactionId,
  getMyPayments,
};
