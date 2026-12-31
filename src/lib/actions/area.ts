import { getToken } from "@/lib/auth-client";

/**
 * Single place for all collection-area API calls (mirrors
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

export interface Area {
  _id: string;
  name: string;
  city: string;
  description: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAreaPayload {
  name: string;
  city: string;
  description?: string;
  isActive?: boolean;
}

/** Partial update — omitted fields are preserved server-side. */
export type UpdateAreaPayload = Partial<CreateAreaPayload>;

export interface DeleteAreaResult {
  action: "deleted" | "deactivated";
  message?: string;
  data: Area | null;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class AreaApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "AreaApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` (see `areaRequest` below)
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

async function areaRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new AreaApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new AreaApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getAreas(options?: {
  activeOnly?: boolean;
}): Promise<Area[]> {
  const query = options?.activeOnly ? "?activeOnly=true" : "";
  const payload = await areaRequest<ApiResponse<Area[]>>(`/api/areas${query}`);
  return payload?.data ?? [];
}

export async function getAreaById(id: string): Promise<Area> {
  const payload = await areaRequest<ApiResponse<Area>>(
    `/api/areas/${encodeURIComponent(id)}`
  );
  return payload.data as Area;
}

export async function createArea(payloadInput: CreateAreaPayload): Promise<Area> {
  const payload = await areaRequest<ApiResponse<Area>>("/api/areas", {
    method: "POST",
    body: JSON.stringify(payloadInput),
  });
  return payload.data as Area;
}

export async function updateArea(
  id: string,
  payloadInput: UpdateAreaPayload
): Promise<Area> {
  const payload = await areaRequest<ApiResponse<Area>>(
    `/api/areas/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payloadInput),
    }
  );
  return payload.data as Area;
}

export async function deleteArea(id: string): Promise<DeleteAreaResult> {
  const payload = await areaRequest<ApiResponse<Area>>(
    `/api/areas/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

  return {
    action: payload?.action === "deactivated" ? "deactivated" : "deleted",
    message: payload?.message,
    data: payload?.data ?? null,
  };
}
