"use client";

import { useCallback } from "react";

import {
  clearToken,
  signOut as signOutFromClient,
  useSession,
  type SessionUser,
  type UserRole,
} from "@/lib/auth-client";

export interface UseAuthResult {
  user: SessionUser | null;
  isLoggedIn: boolean;
  /** True while Better Auth is fetching the session (avoids showing logged-out UI prematurely). */
  isLoading: boolean;
  signOut: () => Promise<void>;
  refresh: () => void;
}

function normalizeRole(role?: string | null): UserRole {
  const normalized = role?.toLowerCase();
  if (normalized === "admin" || normalized === "operator") return normalized;
  return "customer";
}

/**
 * App auth state backed by Better Auth's `useSession()` (see
 * `@/lib/auth-client`). Kept as a thin adapter exposing the shape the
 * layout components expect; prefer `useSession()` directly in new code.
 */
export function useAuth(): UseAuthResult {
  const { data: session, isPending, refetch } = useSession();

  const user: SessionUser | null = session?.user
    ? {
        id: session.user.id,
        name: session.user.name ?? undefined,
        email: session.user.email ?? undefined,
        role: normalizeRole(session.user.role),
        image: session.user.image ?? undefined,
        avatarUrl: session.user.image ?? undefined,
      }
    : null;

  const refresh = useCallback(() => {
    void refetch();
  }, [refetch]);

  const signOut = useCallback(async () => {
    await signOutFromClient();
    clearToken();
  }, []);

  return { user, isLoggedIn: Boolean(user), isLoading: isPending, signOut, refresh };
}

export default useAuth;
