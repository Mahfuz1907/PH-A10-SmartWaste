import { getToken } from "@/lib/auth-client";
import type {
  CollectionRequest,
  RequestStatus,
} from "@/lib/actions/request";

/**
 * Customer dashboard / pickup-request API calls (mirrors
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

export interface CustomerSummary {
  totalRequests: number;
  pendingRequests: number;
  scheduledPickups: number;
  completedCollections: number;
  totalWasteCollected: number;
  totalAmountPaid: number;
}

export interface StatusOverviewPoint {
  status: RequestStatus | string;
  count: number;
}

export interface CustomerOverview {
  summary: CustomerSummary;
  recentRequests: CustomerCollectionRequest[];
  statusOverview: StatusOverviewPoint[];
}

export interface RequestItemSnapshot {
  category: string;
  categoryName: string;
  estimatedWeightKg: number;
  unitPriceSnapshot: number;
  estimatedPrice: number;
  description: string;
  imageUrl: string;
}

export interface CustomerCollectionRequest extends CollectionRequest {
  finalPrice?: number;
  items?: RequestItemSnapshot[];
  preferredDate?: string | null;
  preferredTimeSlot?: string;
  instructions?: string;
  actualWeightKg?: number;
}

export interface CreateCustomerRequestItem {
  categoryId: string;
  estimatedWeightKg: number;
  description?: string;
  /** Uploaded image URL (client uploads first), if any. */
  image?: string;
}

export interface CreateCustomerRequestPayload {
  customerId: string;
  items: CreateCustomerRequestItem[];
  address: string;
  areaId: string;
  preferredDate: string;
  preferredTimeSlot: string;
  instructions?: string;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class CustomerApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "CustomerApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` (see `customerRequest` below)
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
}

async function customerRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new CustomerApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new CustomerApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getCustomerOverview(
  customerId: string
): Promise<CustomerOverview> {
  const payload = await customerRequest<
    ApiResponse<CustomerOverview> & CustomerOverview
  >(`/api/customer/overview?customerId=${encodeURIComponent(customerId)}`);
  return payload as CustomerOverview;
}

export async function createCustomerRequest(
  payloadInput: CreateCustomerRequestPayload
): Promise<CustomerCollectionRequest> {
  const payload = await customerRequest<
    ApiResponse<CustomerCollectionRequest>
  >("/api/customer/requests", {
    method: "POST",
    body: JSON.stringify(payloadInput),
  });
  return payload.data as CustomerCollectionRequest;
}

export interface RecyclingSummaryItem {
  category: string;
  estimatedWeightKg: number;
  unitPriceSnapshot: number;
  estimatedPrice: number;
  description: string;
}

export interface RecyclingSummary {
  totalEstimatedWeightKg: number;
  actualCollectedWeightKg: number | null;
  items: RecyclingSummaryItem[];
}

export interface CustomerRequestDetail extends CustomerCollectionRequest {
  collectionStatus: string;
  finalCollectionFee: number | null;
  scheduledPickupDate: string | null;
  pickupAddress: string;
  collectionNotes: string;
  recyclingSummary: RecyclingSummary;
}

export interface CustomerPayment {
  _id: string;
  requestNumber: string | null;
  transactionId: string | null;
  amount: number;
  currency: string;
  paymentMethod: string;
  paymentDate: string;
  paymentStatus: string;
  details: unknown;
  collectionRequest?: { _id: string; requestNumber?: string } | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface CustomerProfile {
  id: string;
  name: string;
  fullName: string;
  email: string;
  phone: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  avatarUrl: string;
  createdAt: string;
  updatedAt: string;
}

export async function getCustomerRequests(
  customerId: string,
  options?: { search?: string; status?: string; sort?: "asc" | "desc" }
): Promise<CustomerCollectionRequest[]> {
  const params = new URLSearchParams({ customerId });
  if (options?.search?.trim()) params.set("search", options.search.trim());
  if (options?.status && options.status !== "all") {
    params.set("status", options.status);
  }
  if (options?.sort) params.set("sort", options.sort);

  const payload = await customerRequest<
    ApiResponse<CustomerCollectionRequest[]>
  >(`/api/customer/requests?${params.toString()}`);
  return payload?.data ?? [];
}

export async function getCustomerRequestById(
  id: string,
  customerId: string
): Promise<CustomerRequestDetail> {
  const payload = await customerRequest<ApiResponse<CustomerRequestDetail>>(
    `/api/customer/requests/${encodeURIComponent(id)}?customerId=${encodeURIComponent(customerId)}`
  );
  return payload.data as CustomerRequestDetail;
}

export async function cancelCustomerRequest(
  id: string,
  customerId: string
): Promise<CustomerCollectionRequest> {
  const payload = await customerRequest<
    ApiResponse<CustomerCollectionRequest>
  >(
    `/api/customer/requests/${encodeURIComponent(id)}/cancel?customerId=${encodeURIComponent(customerId)}`,
    { method: "PATCH" }
  );
  return payload.data as CustomerCollectionRequest;
}

export async function getCustomerPayments(
  customerId: string
): Promise<CustomerPayment[]> {
  const payload = await customerRequest<ApiResponse<CustomerPayment[]>>(
    `/api/customer/payments?customerId=${encodeURIComponent(customerId)}`
  );
  return payload?.data ?? [];
}

export async function getCustomerProfile(
  customerId: string
): Promise<CustomerProfile> {
  const payload = await customerRequest<ApiResponse<CustomerProfile>>(
    `/api/customer/profile?customerId=${encodeURIComponent(customerId)}`
  );
  return payload.data as CustomerProfile;
}

export async function updateCustomerProfile(
  customerId: string,
  payloadInput: { fullName: string; phone: string }
): Promise<CustomerProfile> {
  const payload = await customerRequest<ApiResponse<CustomerProfile>>(
    `/api/customer/profile?customerId=${encodeURIComponent(customerId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ customerId, ...payloadInput }),
    }
  );
  return payload.data as CustomerProfile;
}
