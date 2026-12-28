// SSLCommerz configuration (placeholder wiring — no payment logic yet).

const sslcommerzConfig = {
  storeId: process.env.SSLCOMMERZ_STORE_ID || '',
  storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || '',
  isLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
  successUrl: process.env.SSLCOMMERZ_SUCCESS_URL || '',
  failUrl: process.env.SSLCOMMERZ_FAIL_URL || '',
  cancelUrl: process.env.SSLCOMMERZ_CANCEL_URL || '',
  ipnUrl: process.env.SSLCOMMERZ_IPN_URL || '',
};

sslcommerzConfig.isConfigured = Boolean(sslcommerzConfig.storeId && sslcommerzConfig.storePassword);

sslcommerzConfig.getBaseUrl = function getBaseUrl() {
  return sslcommerzConfig.isLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';
};

/**
 * TODO: implement payment initiation against the SSLCommerz API.
 * Kept as a stub so paymentController can import a stable interface.
 */
async function initPayment() {
  const error = new Error('SSLCommerz payment initiation is not implemented yet');
  error.statusCode = 501;
  throw error;
}

module.exports = sslcommerzConfig;
module.exports.sslcommerzConfig = sslcommerzConfig;
module.exports.initPayment = initPayment;
module.exports.default = sslcommerzConfig;
