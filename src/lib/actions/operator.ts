import { getToken } from "@/lib/auth-client";

/**
 * Single place for all operator API calls (mirrors src/lib/actions/category.ts).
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

export interface Operator {
  _id: string;
  fullName: string;
  email: string;
  phone: string;
  role?: string;
  isActive: boolean;
  mustChangePassword?: boolean;
  assignedRequestCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorStats {
  totalAssigned: number;
  pending: number;
  inProgress: number;
  completed: number;
  totalWeightKg: number;
  totalEarnings: number;
}

export interface AssignedCollectionRequest {
  _id: string;
  status: string;
  weightKg?: number;
  estimatedPrice?: number;
  finalPrice?: number;
  pickupAddress?: string;
  scheduledAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
  category?: { _id: string; name: string } | string | null;
  [key: string]: unknown;
}

export interface OperatorDetails extends Operator {
  assignedRequests: AssignedCollectionRequest[];
  stats: OperatorStats;
}

export interface CreateOperatorPayload {
  fullName: string;
  email: string;
  phone: string;
  /** Admin-set temporary password (min. 6 chars); hashed server-side, operator must change it on first login. */
  temporaryPassword: string;
  isActive?: boolean;
}

/** Partial update; `temporaryPassword` is only sent when resetting the password. */
export type UpdateOperatorPayload = Partial<CreateOperatorPayload>;

export interface DeleteOperatorResult {
  action: "deleted" | "deactivated";
  message?: string;
  data: Operator | null;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class OperatorApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "OperatorApiError";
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
  action?: string;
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
    throw new OperatorApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new OperatorApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getOperators(options?: {
  activeOnly?: boolean;
}): Promise<Operator[]> {
  const query = options?.activeOnly ? "?activeOnly=true" : "";
  const payload = await operatorRequest<ApiResponse<Operator[]>>(
    `/api/operators${query}`
  );
  return payload?.data ?? [];
}

export async function getOperatorById(id: string): Promise<OperatorDetails> {
  const payload = await operatorRequest<ApiResponse<OperatorDetails>>(
    `/api/operators/${encodeURIComponent(id)}`
  );
  return payload.data as OperatorDetails;
}

export async function createOperator(
  payloadInput: CreateOperatorPayload
): Promise<Operator> {
  const payload = await operatorRequest<ApiResponse<Operator>>("/api/operators", {
    method: "POST",
    body: JSON.stringify(payloadInput),
  });
  return payload.data as Operator;
}

export async function updateOperator(
  id: string,
  payloadInput: UpdateOperatorPayload
): Promise<Operator> {
  const payload = await operatorRequest<ApiResponse<Operator>>(
    `/api/operators/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payloadInput),
    }
  );
  return payload.data as Operator;
}

export async function deleteOperator(id: string): Promise<DeleteOperatorResult> {
  const payload = await operatorRequest<ApiResponse<Operator>>(
    `/api/operators/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

  return {
    action: payload?.action === "deactivated" ? "deactivated" : "deleted",
    message: payload?.message,
    data: payload?.data ?? null,
  };
}
