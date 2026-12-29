"use client";

import { useCallback, useEffect, useState } from "react";

import {
  AUTH_CHANGED_EVENT,
  getSession,
  signOut as signOutFromClient,
  type SessionUser,
} from "@/lib/auth-client";

export interface UseAuthResult {
  user: SessionUser | null;
  isLoggedIn: boolean;
  /** True only until the first client-side session read completes (avoids hydration mismatch). */
  isLoading: boolean;
  signOut: () => Promise<void>;
  refresh: () => void;
}

/**
 * Client auth state subscribe-to `getSession()` in `@/lib/auth-client`.
 * Updates on same-tab login/logout (custom event), cross-tab changes
 * (`storage` event), and window refocus.
 */
export function useAuth(): UseAuthResult {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(() => {
    setUser(getSession()?.user ?? null);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    refresh();

    window.addEventListener(AUTH_CHANGED_EVENT, refresh);
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);

    return () => {
      window.removeEventListener(AUTH_CHANGED_EVENT, refresh);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  const signOut = useCallback(async () => {
    await signOutFromClient();
    setUser(null);
    setIsLoading(false);
  }, []);

  return { user, isLoggedIn: Boolean(user), isLoading, signOut, refresh };
}

export default useAuth;
