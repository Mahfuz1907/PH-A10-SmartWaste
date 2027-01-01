"use client";

import { useEffect, useRef } from "react";

import { clearToken, getToken, setToken, useSession } from "@/lib/auth-client";

/**
 * Keeps the legacy Bearer JWT in sync with the Better Auth session for all
 * login paths (email/password, Google OAuth callback, sign-up, session restore)
 * and clears it on sign-out. Frontend API helpers already attach the token.
 */
export function AuthTokenSync() {
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id ?? null;
  const syncedFor = useRef<string | null>(null);

  useEffect(() => {
    if (isPending) return;

    if (!userId) {
      if (getToken()) clearToken();
      syncedFor.current = null;
      return;
    }

    if (syncedFor.current === userId) return;
    syncedFor.current = userId;

    let cancelled = false;
    fetch("/api/auth-token", { credentials: "include", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (cancelled) return;
        if (payload?.success && typeof payload?.data?.token === "string") {
          setToken(payload.data.token);
        } else {
          syncedFor.current = null;
        }
      })
      .catch(() => {
        if (!cancelled) syncedFor.current = null;
      });

    return () => {
      cancelled = true;
    };
  }, [isPending, userId]);

  return null;
}

export default AuthTokenSync;
