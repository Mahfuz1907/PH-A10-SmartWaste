// Central API client for the Express backend.
// Sends `Authorization: Bearer <token>` (from src/lib/auth-client.ts) on every request
// when a token is available.

import { getToken } from "./auth-client";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "/api";

export interface ApiRequestOptions extends RequestInit {
  /** Skip the Authorization header even if a token exists. */
  skipAuth?: boolean;
}

export async function apiFetch<T = unknown>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const { skipAuth, headers, ...init } = options;
  const token = skipAuth ? null : getToken();

  const response = await fetch(`${API_BASE_URL}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  const data = (await response.json().catch(() => null)) as T;

  if (!response.ok) {
    const message =
      (data as { message?: string } | null)?.message ||
      `API request failed: ${response.status} ${response.statusText}`;
    throw new Error(message);
  }

  return data;
}

export const api = {
  get: <T = unknown>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "GET" }),
  post: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "POST", body: JSON.stringify(body ?? {}) }),
  put: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "PUT", body: JSON.stringify(body ?? {}) }),
  patch: <T = unknown>(path: string, body?: unknown, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "PATCH", body: JSON.stringify(body ?? {}) }),
  delete: <T = unknown>(path: string, options?: ApiRequestOptions) =>
    apiFetch<T>(path, { ...options, method: "DELETE" }),
  health: () => apiFetch<{ status: string }>("/health", { skipAuth: true }),
};

export { API_BASE_URL };
export default api;
