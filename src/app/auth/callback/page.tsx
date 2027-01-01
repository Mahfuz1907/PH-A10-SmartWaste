"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { getDashboardPath, useSession } from "@/lib/auth-client";

/**
 * Role-aware redirect target used after social OAuth (Google) sign-in.
 * Sends customers -> /dashboard, operators -> /operator/dashboard,
 * admins -> /admin/dashboard, and unauthenticated visitors -> /login.
 */
export default function AuthCallbackPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();

  useEffect(() => {
    if (isPending) return;

    if (!session?.user) {
      router.replace("/login?error=oauth");
      return;
    }

    router.replace(getDashboardPath(session.user.role));
    router.refresh();
  }, [isPending, session, router]);

  return (
    <section
      className="container flex min-h-[60vh] flex-col items-center justify-center gap-3 px-4 py-16 text-center"
      aria-live="polite"
    >
      <Loader2
        className="h-8 w-8 animate-spin text-emerald-600"
        aria-hidden="true"
      />
      <p className="text-base font-medium">Signing you in…</p>
      <p className="text-sm text-muted-foreground">
        Redirecting to your dashboard.
      </p>
    </section>
  );
}
