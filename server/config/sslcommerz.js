/**
 * SSLCommerz configuration + gateway client (ESM).
 *
 * Env (either naming scheme is accepted):
 *  - SSLCOMMERZ_STORE_ID / SSLCZ_STORE_ID
 *  - SSLCOMMERZ_STORE_PASSWORD / SSLCZ_STORE_PASSWORD
 *  - SSLCOMMERZ_IS_LIVE / SSLCZ_IS_LIVE ("true" for live, otherwise sandbox)
 * Callback URLs are derived from the deployment origin (see
 * getCallbackUrls) unless explicit SSLCOMMERZ_*_URL overrides are set.
 */

export function getSslcommerzConfig() {
  return {
    storeId: process.env.SSLCOMMERZ_STORE_ID || process.env.SSLCZ_STORE_ID || "",
    storePassword:
      process.env.SSLCOMMERZ_STORE_PASSWORD ||
      process.env.SSLCZ_STORE_PASSWORD ||
      "",
    isLive:
      process.env.SSLCOMMERZ_IS_LIVE === "true" ||
      process.env.SSLCZ_IS_LIVE === "true",
  };
}

export const sslcommerzConfig = {
  get storeId() {
    return getSslcommerzConfig().storeId;
  },
  get storePassword() {
    return getSslcommerzConfig().storePassword;
  },
  get isLive() {
    return getSslcommerzConfig().isLive;
  },
  get isConfigured() {
    const config = getSslcommerzConfig();
    return Boolean(config.storeId && config.storePassword);
  },
  getBaseUrl() {
    return getSslcommerzConfig().isLive
      ? "https://securepay.sslcommerz.com"
      : "https://sandbox.sslcommerz.com";
  },
};

export function getCallbackUrls() {
  const backendBase = (
    process.env.SSLCOMMERZ_CALLBACK_BASE_URL ||
    process.env.BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.CLIENT_URL ||
    process.env.FRONTEND_URL ||
    "http://localhost:5000"
  )
    .replace(/\/$/, "")
    .replace(/\/api$/, "");

  return {
    successUrl:
      process.env.SSLCOMMERZ_SUCCESS_URL || `${backendBase}/api/payments/success`,
    failUrl: process.env.SSLCOMMERZ_FAIL_URL || `${backendBase}/api/payments/fail`,
    cancelUrl:
      process.env.SSLCOMMERZ_CANCEL_URL || `${backendBase}/api/payments/cancel`,
    ipnUrl: process.env.SSLCOMMERZ_IPN_URL || `${backendBase}/api/payments/ipn`,
  };
}

/**
 * Create a payment session at the gateway.
 * Returns the parsed gateway response (includes GatewayPageURL on success).
 */
export async function initiateSslcommerzPayment(params) {
  const config = getSslcommerzConfig();
  if (!config.storeId || !config.storePassword) {
    const error = new Error("Payment gateway is not configured");
    error.statusCode = 500;
    throw error;
  }

  const formBody = new URLSearchParams({
    store_id: config.storeId,
    store_passwd: config.storePassword,
    total_amount: String(params.totalAmount),
    currency: params.currency || "BDT",
    tran_id: params.transactionId,
    success_url: params.successUrl,
    fail_url: params.failUrl,
    cancel_url: params.cancelUrl,
    ipn_url: params.ipnUrl,
    cus_name: params.customerName || "Customer",
    cus_email: params.customerEmail || "customer@example.com",
    cus_phone: params.customerPhone || "0000000000",
    ship_name: params.shipName || params.customerName || "Customer",
    ship_add1: params.shipAddress || "Bangladesh",
    ship_city: params.shipCity || "Dhaka",
    ship_country: "Bangladesh",
    product_name: params.productName || "Waste collection",
    product_category: "Waste Collection",
    product_profile: "general-multimodal",
    ...(params.valueA ? { value_a: String(params.valueA) } : {}),
  });

  const response = await fetch(`${sslcommerzConfig.getBaseUrl()}/gwprocess/v4/api.php`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formBody,
  });

  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.status !== "SUCCESS") {
    const error = new Error(
      data?.message || data?.failedreason || "SSLCommerz payment initiation failed"
    );
    error.statusCode = 502;
    error.gatewayResponse = data;
    throw error;
  }

  return data;
}

/**
 * Verify a completed transaction server-side via the SSLCommerz validation
 * API. Returns the parsed validation response (status VALID/VALIDATED when
 * the payment truly succeeded at the gateway).
 */
export async function validateSslcommerzTransaction(valId) {
  const config = getSslcommerzConfig();
  if (!config.storeId || !config.storePassword) {
    const error = new Error("Payment gateway is not configured");
    error.statusCode = 500;
    throw error;
  }

  const query = new URLSearchParams({
    val_id: String(valId),
    store_id: config.storeId,
    store_passwd: config.storePassword,
    v: "1",
    format: "json",
  });

  const response = await fetch(
    `${sslcommerzConfig.getBaseUrl()}/validator/api/validationserverAPI.php?${query.toString()}`
  );
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) {
    const error = new Error("SSLCommerz transaction validation failed");
    error.statusCode = 502;
    throw error;
  }
  return data;
}

export default sslcommerzConfig;
