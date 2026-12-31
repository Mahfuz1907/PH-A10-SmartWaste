import { getToken } from "@/lib/auth-client";
import type { CustomerCollectionRequest } from "@/lib/actions/customer";

/**
 * Operator dashboard API calls (own assigned requests only — mirrors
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

export interface OperatorOverviewSummary {
  totalAssigned: number;
  newAssigned: number;
  scheduledPickups: number;
  collectedRequests: number;
  completedRequests: number;
  totalCollectedWeightKg: number;
}

export interface CollectionStatisticsPoint {
  status: string;
  count: number;
}

export interface WasteCategoryDistributionPoint {
  category: string;
  name: string;
  weightKg: number;
  requests: number;
}

export interface TotalCollectedWeightPoint {
  month: string;
  weightKg: number;
}

export interface OperatorOverviewCharts {
  collectionStatistics: CollectionStatisticsPoint[];
  wasteCategoryDistribution: WasteCategoryDistributionPoint[];
  totalCollectedWeight: TotalCollectedWeightPoint[];
}

export interface OperatorOverview {
  summary: OperatorOverviewSummary;
  charts: OperatorOverviewCharts;
}

/** Assigned request as returned by GET /api/operator/requests. */
export type OperatorAssignedRequest = CustomerCollectionRequest;

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class OperatorDashboardApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "OperatorDashboardApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` (see `operatorRequest` below)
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

async function operatorRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new OperatorDashboardApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new OperatorDashboardApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getOperatorOverview(
  operatorId: string
): Promise<OperatorOverview> {
  const payload = await operatorRequest<
    ApiResponse<OperatorOverview> & OperatorOverview
  >(`/api/operator/overview?operatorId=${encodeURIComponent(operatorId)}`);
  return payload as OperatorOverview;
}

export async function getOperatorRequests(
  operatorId: string,
  options?: { search?: string; status?: string; sort?: "asc" | "desc" }
): Promise<OperatorAssignedRequest[]> {
  const params = new URLSearchParams({ operatorId });
  if (options?.search?.trim()) params.set("search", options.search.trim());
  if (options?.status && options.status !== "all") {
    params.set("status", options.status);
  }
  if (options?.sort) params.set("sort", options.sort);

  const payload = await operatorRequest<ApiResponse<OperatorAssignedRequest[]>>(
    `/api/operator/requests?${params.toString()}`
  );
  return payload?.data ?? [];
}

export interface RecyclingCenterSummary {
  _id: string;
  name: string;
  address?: string;
  isActive?: boolean;
  [key: string]: unknown;
}

export interface RecyclingRecord {
  _id: string;
  category:
    | { _id: string; name: string; [key: string]: unknown }
    | string;
  actualWeight: number;
  recyclableWeight: number;
  nonRecyclableWeight: number;
  recyclingCenter: RecyclingCenterSummary | string | null;
  notes: string;
  status: "PENDING" | "PROCESSED" | string;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

export interface OperatorRequestDetail
  extends Omit<CustomerCollectionRequest, "status" | "finalPrice" | "actualWeightKg"> {
  status: string;
  collectionStatus: string;
  scheduledDate?: string | null;
  scheduledTimeSlot?: string;
  collectionDate?: string | null;
  collectionNotes?: string;
  collectionProofImageUrl?: string;
  actualWeightKg?: number | null;
  finalPrice?: number | null;
  finalFee: number | null;
  recyclingRecords: RecyclingRecord[];
  recyclingSummary: {
    totalActualWeightKg: number;
    totalRecyclableWeightKg: number;
    totalNonRecyclableWeightKg: number;
    processedCount: number;
    totalCount: number;
  };
}

export interface OperatorRecyclingRequest extends OperatorAssignedRequest {
  recyclingRecords: RecyclingRecord[];
  allProcessed: boolean;
}

export interface ScheduleOperatorRequestPayload {
  scheduledDate: string;
  scheduledTimeSlot: string;
}

export interface CollectOperatorRequestPayload {
  items: { categoryId: string; actualWeightKg: number }[];
  collectionDate?: string;
  notes?: string;
  proofImageUrl?: string;
}

export interface SaveRecyclingRecordInput {
  categoryId: string;
  actualWeight: number;
  recyclableWeight: number;
  nonRecyclableWeight: number;
  recyclingCenterId?: string | null;
  notes?: string;
  status?: "PENDING" | "PROCESSED";
}

export interface SaveOperatorRecyclingPayload {
  requestId: string;
  records?: SaveRecyclingRecordInput[];
  markCompleted?: boolean;
}

export interface SaveOperatorRecyclingResult {
  request: OperatorAssignedRequest;
  recyclingRecords: RecyclingRecord[];
  allProcessed: boolean;
}

export async function getOperatorRequestById(
  id: string,
  operatorId: string
): Promise<OperatorRequestDetail> {
  const payload = await operatorRequest<ApiResponse<OperatorRequestDetail>>(
    `/api/operator/requests/${encodeURIComponent(id)}?operatorId=${encodeURIComponent(operatorId)}`
  );
  return payload.data as OperatorRequestDetail;
}

export async function scheduleOperatorRequest(
  id: string,
  operatorId: string,
  payloadInput: ScheduleOperatorRequestPayload
): Promise<OperatorAssignedRequest> {
  const payload = await operatorRequest<ApiResponse<OperatorAssignedRequest>>(
    `/api/operator/requests/${encodeURIComponent(id)}/schedule?operatorId=${encodeURIComponent(operatorId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ operatorId, ...payloadInput }),
    }
  );
  return payload.data as OperatorAssignedRequest;
}

export async function collectOperatorRequest(
  id: string,
  operatorId: string,
  payloadInput: CollectOperatorRequestPayload
): Promise<OperatorAssignedRequest> {
  const payload = await operatorRequest<ApiResponse<OperatorAssignedRequest>>(
    `/api/operator/requests/${encodeURIComponent(id)}/collect?operatorId=${encodeURIComponent(operatorId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ operatorId, ...payloadInput }),
    }
  );
  return payload.data as OperatorAssignedRequest;
}

export async function finalizeOperatorFee(
  id: string,
  operatorId: string
): Promise<OperatorAssignedRequest> {
  const payload = await operatorRequest<ApiResponse<OperatorAssignedRequest>>(
    `/api/operator/requests/${encodeURIComponent(id)}/finalize-fee?operatorId=${encodeURIComponent(operatorId)}`,
    {
      method: "POST",
      body: JSON.stringify({ operatorId }),
    }
  );
  return payload.data as OperatorAssignedRequest;
}

export async function getOperatorRecycling(
  operatorId: string
): Promise<OperatorRecyclingRequest[]> {
  const payload = await operatorRequest<ApiResponse<OperatorRecyclingRequest[]>>(
    `/api/operator/recycling?operatorId=${encodeURIComponent(operatorId)}`
  );
  return payload?.data ?? [];
}

export async function saveOperatorRecycling(
  operatorId: string,
  payloadInput: SaveOperatorRecyclingPayload
): Promise<SaveOperatorRecyclingResult> {
  const payload = await operatorRequest<
    ApiResponse<SaveOperatorRecyclingResult>
  >(`/api/operator/recycling?operatorId=${encodeURIComponent(operatorId)}`, {
    method: "POST",
    body: JSON.stringify({ operatorId, ...payloadInput }),
  });
  return payload.data as SaveOperatorRecyclingResult;
}

export async function getRecyclingCenters(
  operatorId: string
): Promise<RecyclingCenterSummary[]> {
  const payload = await operatorRequest<ApiResponse<RecyclingCenterSummary[]>>(
    `/api/operator/recycling-centers?operatorId=${encodeURIComponent(operatorId)}`
  );
  return payload?.data ?? [];
}
