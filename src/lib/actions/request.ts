import { getToken } from "@/lib/auth-client";

/**
 * Single place for all collection-request API calls (mirrors
 * src/lib/actions/category.ts).
 *
 * Base URL: `NEXT_PUBLIC_API_URL` (with a trailing `/api` stripped if present,
 * so both `http://localhost:5000` and `http://localhost:5000/api` work),
 * falling back to `http://localhost:5000`. Paths below append `/api/...`.
 */

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:5000")
)
  .replace(/\/$/, "")
  .replace(/\/api$/, "");

export const REQUEST_STATUSES = [
  "PENDING",
  "APPROVED",
  "REJECTED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;

export type RequestStatus = (typeof REQUEST_STATUSES)[number];

export const PAYMENT_STATUSES = [
  "UNPAID",
  "PENDING",
  "PAID",
  "FAILED",
  "REFUNDED",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

/** Populated reference sub-documents returned by the API (ids fall back to strings). */
export interface PopulatedUser {
  _id: string;
  name?: string;
  fullName?: string;
  email?: string;
  phone?: string;
  role?: string;
  isActive?: boolean;
}

export interface PopulatedArea {
  _id: string;
  name: string;
  city: string;
  description?: string;
  isActive?: boolean;
}

export interface PopulatedCategory {
  _id: string;
  name: string;
  description?: string;
  pricePerKg?: number;
  imageUrl?: string;
  isActive?: boolean;
}

export interface CollectionRequest {
  _id: string;
  requestNumber: string;
  customer: PopulatedUser | string;
  customerName: string;
  customerPhone: string;
  area: PopulatedArea | string;
  address: string;
  category: PopulatedCategory | string;
  estimatedWeightKg: number;
  estimatedPrice: number;
  operator: PopulatedUser | string | null;
  status: RequestStatus;
  paymentStatus: PaymentStatus;
  rejectionReason: string;
  hasCollectionRecord: boolean;
  hasPaymentRecord: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRequestPayload {
  customer: string;
  customerName?: string;
  customerPhone?: string;
  area: string;
  address: string;
  category: string;
  estimatedWeightKg?: number;
  estimatedPrice?: number;
}

export interface DeleteRequestResult {
  action: "deleted";
  message?: string;
  data: CollectionRequest | null;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class RequestApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "RequestApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` (see `requestRequest` below)
 * so cookie-based auth keeps working alongside JWT.
 */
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
  action?: string;
}

async function requestRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: "include",
      headers: {
        ...getAuthHeaders(),
        ...(init.headers ?? {}),
      },
    });
  } catch (networkError) {
    throw new RequestApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new RequestApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getRequests(options?: {
  search?: string;
  status?: string;
  paymentStatus?: string;
}): Promise<CollectionRequest[]> {
  const params = new URLSearchParams();
  if (options?.search?.trim()) params.set("search", options.search.trim());
  if (options?.status && options.status !== "all") params.set("status", options.status);
  if (options?.paymentStatus && options.paymentStatus !== "all") {
    params.set("paymentStatus", options.paymentStatus);
  }
  const query = params.toString() ? `?${params.toString()}` : "";

  const payload = await requestRequest<ApiResponse<CollectionRequest[]>>(
    `/api/requests${query}`
  );
  return payload?.data ?? [];
}

export async function getRequestById(id: string): Promise<CollectionRequest> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>(
    `/api/requests/${encodeURIComponent(id)}`
  );
  return payload.data as CollectionRequest;
}

export async function createRequest(
  payloadInput: CreateRequestPayload
): Promise<CollectionRequest> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>("/api/requests", {
    method: "POST",
    body: JSON.stringify(payloadInput),
  });
  return payload.data as CollectionRequest;
}

export async function approveAndAssign(
  id: string,
  operatorId: string
): Promise<CollectionRequest> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>(
    `/api/requests/${encodeURIComponent(id)}/approve`,
    {
      method: "PATCH",
      body: JSON.stringify({ operatorId }),
    }
  );
  return payload.data as CollectionRequest;
}

export async function reassignOperator(
  id: string,
  operatorId: string
): Promise<CollectionRequest> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>(
    `/api/requests/${encodeURIComponent(id)}/reassign`,
    {
      method: "PATCH",
      body: JSON.stringify({ operatorId }),
    }
  );
  return payload.data as CollectionRequest;
}

export async function rejectRequest(
  id: string,
  rejectionReason: string
): Promise<CollectionRequest> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>(
    `/api/requests/${encodeURIComponent(id)}/reject`,
    {
      method: "PATCH",
      body: JSON.stringify({ rejectionReason }),
    }
  );
  return payload.data as CollectionRequest;
}

export async function deleteRequest(id: string): Promise<DeleteRequestResult> {
  const payload = await requestRequest<ApiResponse<CollectionRequest>>(
    `/api/requests/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

  return {
    action: "deleted",
    message: payload?.message,
    data: payload?.data ?? null,
  };
}
