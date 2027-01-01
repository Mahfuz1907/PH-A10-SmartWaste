import { getToken } from "@/lib/auth-client";

/**
 * In-app notification calls (mirrors src/lib/actions/category.ts).
 * Base URL logic matches the other actions modules.
 */

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL ||
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:5000")
)
  .replace(/\/$/, "")
  .replace(/\/api$/, "");

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  isRead: boolean;
  request:
    | { _id: string; requestNumber?: string; status?: string }
    | string
    | null;
  createdAt: string;
  updatedAt: string;
  [key: string]: unknown;
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class NotificationApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "NotificationApiError";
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
  count?: number;
  unreadCount?: number;
}

async function notificationRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<T> {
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
    throw new NotificationApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<T> | null;

  if (!response.ok) {
    throw new NotificationApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as T;
}

export async function getNotifications(options?: {
  unreadOnly?: boolean;
}): Promise<AppNotification[]> {
  const query = options?.unreadOnly ? "?unreadOnly=true" : "";
  const payload = await notificationRequest<ApiResponse<AppNotification[]>>(
    `/api/notifications${query}`
  );
  return payload?.data ?? [];
}

export async function markNotificationRead(
  id: string
): Promise<AppNotification> {
  const payload = await notificationRequest<ApiResponse<AppNotification>>(
    `/api/notifications/${encodeURIComponent(id)}/read`,
    { method: "PATCH" }
  );
  return payload.data as AppNotification;
}

export async function markAllNotificationsRead(): Promise<{ modifiedCount: number }> {
  const payload = await notificationRequest<
    ApiResponse<{ modifiedCount: number }>
  >("/api/notifications/read-all", { method: "PATCH" });
  return payload.data ?? { modifiedCount: 0 };
}
