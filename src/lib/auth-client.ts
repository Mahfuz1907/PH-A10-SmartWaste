import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";
// Type-only import: `auth` is server config (MongoClient, secrets) and must
// never be bundled into the browser. `inferAdditionalFields` only needs its type.
import type { auth } from "./auth";

function isLocalhostUrl(value: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(?::\d+)?\/?$/i.test(value);
}

function resolveAuthBaseUrl(): string | undefined {
  const configured =
    process.env.NEXT_PUBLIC_BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL;

  if (typeof window === "undefined") return configured;

  const origin = window.location.origin;
  // On a deployed origin, ignore a stale localhost public auth URL so
  // Better Auth requests always stay on the current frontend origin.
  if (configured && isLocalhostUrl(configured) && !isLocalhostUrl(origin)) {
    return origin;
  }
  return configured || origin;
}

export const authClient = createAuthClient({
  baseURL: resolveAuthBaseUrl(),
  plugins: [inferAdditionalFields<typeof auth>()],
});

export const { signIn, signUp, useSession, signOut } = authClient;

const TOKEN_KEY = "smart-waste-token";

/** Dispatched on same-tab legacy JWT login/logout so token-based consumers update instantly. */
export const AUTH_CHANGED_EVENT = "smart-waste-auth-changed";

export type UserRole = "customer" | "operator" | "admin";

export interface SessionUser {
  id: string;
  name?: string;
  email?: string;
  role?: UserRole;
  /** Preferred avatar field used by our API/models. */
  avatarUrl?: string;
  /** Alias used by Better Auth (`user.image`). */
  image?: string;
}

function notifyAuthChanged(): void {
  if (typeof window === "undefined") return;
  try {
    window.dispatchEvent(new Event(AUTH_CHANGED_EVENT));
  } catch {
    // ignore
  }
}

function normalizeRole(role: unknown): UserRole {
  const normalized = typeof role === "string" ? role.toLowerCase() : "";
  if (normalized === "admin" || normalized === "operator") return normalized;
  return "customer";
}

/** Role-based dashboard home used by the Navbar/sidebar links. */
export function getDashboardPath(role?: string | null): string {
  switch (normalizeRole(role)) {
    case "admin":
      return "/admin/dashboard";
    case "operator":
      return "/operator/dashboard";
    default:
      return "/dashboard";
  }
}

/** Role-based profile route used by the Navbar dropdown and sidebars. */
export function getProfilePath(role?: string | null): string {
  switch (normalizeRole(role)) {
    case "admin":
      return "/admin/profile";
    case "operator":
      return "/operator/profile";
    default:
      return "/dashboard/profile";
  }
}

/**
 * Decode a JWT payload for display-only claims (name/email/role/avatar) in the UI.
 * This is NOT verification — the Express API still verifies the token on every request.
 */
function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;

  try {
    const base64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(
      base64.length + ((4 - (base64.length % 4)) % 4),
      "=",
    );
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as Record<
      string,
      unknown
    >;
  } catch {
    return null;
  }
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage unavailable (private mode) — ignore for scaffold
  }
  notifyAuthChanged();
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore
  }
  notifyAuthChanged();
}

/**
 * Current session for UI display. Reads the stored JWT and surfaces its
 * (unverified) display claims; swap this body for Better Auth's
 * `getSession()` when that integration lands.
 */
export function getSession(): { user: SessionUser } | null {
  const token = getToken();
  if (!token) return null;

  const payload = decodeJwtPayload(token);
  if (!payload) return { user: { id: "unknown" } };

  const idValue = payload.sub ?? payload.id ?? payload._id;
  const avatarValue = payload.avatarUrl ?? payload.image ?? payload.picture;

  return {
    user: {
      id:
        typeof idValue === "string" || typeof idValue === "number"
          ? String(idValue)
          : "unknown",
      name: typeof payload.name === "string" ? payload.name : undefined,
      email: typeof payload.email === "string" ? payload.email : undefined,
      role: normalizeRole(payload.role),
      avatarUrl: typeof avatarValue === "string" ? avatarValue : undefined,
      image: typeof avatarValue === "string" ? avatarValue : undefined,
    },
  };
}
