import { getToken } from "@/lib/auth-client";

/**
 * Single place for all category API calls (used by the admin categories page
 * and future customer pickup UI).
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

export interface Category {
  _id: string;
  name: string;
  description: string;
  pricePerKg: number;
  imageUrl: string;
  imagePublicId?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryPayload {
  name: string;
  description: string;
  pricePerKg: number;
  imageUrl: string;
  imagePublicId?: string;
  isActive?: boolean;
}

/** Partial update — omitted fields (incl. imageUrl/imagePublicId) are preserved server-side. */
export type UpdateCategoryPayload = Partial<CreateCategoryPayload>;

export interface DeleteCategoryResult {
  action: "deleted" | "deactivated";
  message?: string;
  data: Category | null;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class CategoryApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "CategoryApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` (see `categoryRequest` below)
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

async function categoryRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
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
    throw new CategoryApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new CategoryApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getCategories(
  options?: { activeOnly?: boolean }
): Promise<Category[]> {
  const query = options?.activeOnly ? "?activeOnly=true" : "";
  const payload = await categoryRequest<ApiResponse<Category[]>>(
    `/api/categories${query}`
  );
  return payload?.data ?? [];
}

export async function getCategoryById(id: string): Promise<Category> {
  const payload = await categoryRequest<ApiResponse<Category>>(
    `/api/categories/${encodeURIComponent(id)}`
  );
  return payload.data as Category;
}

export async function createCategory(
  payloadInput: CreateCategoryPayload
): Promise<Category> {
  const payload = await categoryRequest<ApiResponse<Category>>("/api/categories", {
    method: "POST",
    body: JSON.stringify(payloadInput),
  });
  return payload.data as Category;
}

export async function updateCategory(
  id: string,
  payloadInput: UpdateCategoryPayload
): Promise<Category> {
  const payload = await categoryRequest<ApiResponse<Category>>(
    `/api/categories/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payloadInput),
    }
  );
  return payload.data as Category;
}

export async function deleteCategory(id: string): Promise<DeleteCategoryResult> {
  const payload = await categoryRequest<ApiResponse<Category>>(
    `/api/categories/${encodeURIComponent(id)}`,
    { method: "DELETE" }
  );

  return {
    action: payload?.action === "deactivated" ? "deactivated" : "deleted",
    message: payload?.message,
    data: payload?.data ?? null,
  };
}
