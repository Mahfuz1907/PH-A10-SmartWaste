import { getToken } from "@/lib/auth-client";

/**
 * SSLCommerz payment initiation calls (mirrors src/lib/actions/category.ts).
 *
 * Base URL: `NEXT_PUBLIC_API_URL` (with a trailing `/api` stripped if present,
 * so both `http://localhost:5000` and `http://localhost:5000/api` work),
 * falling back to `http://localhost:5000` locally and relative (same-origin)
 * in production.
 */

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:5000")
)
  .replace(/\/$/, "")
  .replace(/\/api$/, "");

export interface InitiatePaymentResult {
  paymentId: string;
  transactionId: string;
  amount: number;
  currency: string;
  status: string;
  paymentUrl: string;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class PaymentApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "PaymentApiError";
    this.status = status;
    this.code = code;
  }
}

export function getAuthHeaders(): Record<string, string> {
  let token: string | null = null;
  try {
    token = getToken();
  } catch {
    token = null;
  }

  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  code?: string;
  data?: T;
}

export async function initiatePayment(
  requestId: string
): Promise<InitiatePaymentResult> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/payments/initiate`, {
      method: "POST",
      credentials: "include",
      headers: getAuthHeaders(),
      body: JSON.stringify({ requestId }),
    });
  } catch (networkError) {
    throw new PaymentApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | ApiResponse<InitiatePaymentResult>
    | null;

  if (!response.ok || !payload?.data?.paymentUrl) {
    throw new PaymentApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload.data;
}
