import { getToken } from "@/lib/auth-client";
import type { CollectionRequest } from "@/lib/actions/request";

/**
 * Admin overview API calls (mirrors src/lib/actions/category.ts).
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

export interface AdminSummary {
  totalCustomers: number;
  totalOperators: number;
  totalRequests: number;
  pendingRequests: number;
  scheduledPickups: number;
  completedRequests: number;
  totalWasteCollected: number;
  totalRecycledWaste: number;
  totalRevenue: number;
}

export interface MonthlyRequestsPoint {
  month: string;
  requests: number;
}

export interface MonthlyRevenuePoint {
  month: string;
  revenue: number;
}

export interface WasteByCategoryPoint {
  category: string;
  name: string;
  weightKg: number;
  requests: number;
}

export interface RecycledVsNonRecycledPoint {
  name: string;
  value: number;
}

export interface StatusDistributionPoint {
  status: string;
  count: number;
}

export interface AdminOverviewCharts {
  monthlyRequests: MonthlyRequestsPoint[];
  monthlyRevenue: MonthlyRevenuePoint[];
  wasteByCategory: WasteByCategoryPoint[];
  recycledVsNonRecycled: RecycledVsNonRecycledPoint[];
  statusDistribution: StatusDistributionPoint[];
}

export interface AdminOverview {
  summary: AdminSummary;
  charts: AdminOverviewCharts;
  recentRequests: CollectionRequest[];
}

/** Normalized API error carrying the server `message` plus HTTP status info. */
export class AdminApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = code;
  }
}

/**
 * Centralized auth headers: JSON content type plus a Bearer token when one is
 * available from the single token helper (`getToken()` in auth-client).
 * Requests also send `credentials: "include"` so cookie-based auth keeps
 * working alongside JWT.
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

export async function getAdminOverview(): Promise<AdminOverview> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/overview`, {
      credentials: "include",
      headers: getAuthHeaders(),
    });
  } catch (networkError) {
    throw new AdminApiError(
      networkError instanceof Error
        ? `Network request failed: ${networkError.message}`
        : "Network request failed. Is the API server running?",
      0
    );
  }

  const payload = (await response.json().catch(() => null)) as AdminOverview &
    ApiResponse<AdminOverview> | null;

  if (!response.ok) {
    throw new AdminApiError(
      payload?.message || `Request failed: ${response.status} ${response.statusText}`,
      response.status,
      payload?.code
    );
  }

  return payload as AdminOverview;
}
