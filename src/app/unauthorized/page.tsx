import type { Metadata } from "next";
import Link from "next/link";
import { Home, Lock, LogIn } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Unauthorized",
};

export default function UnauthorizedPage() {
  return (
    <section className="container flex min-h-[65vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center shadow-lg">
        <CardHeader className="items-center">
          <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
            <Lock className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold uppercase tracking-wider text-amber-600 dark:text-amber-400">
            401 Unauthorized
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Sign in required
          </CardTitle>
          <CardDescription>
            You need to be signed in to view this page. Please log in with an
            active account to continue.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            asChild
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Link href="/login">
              <LogIn className="mr-2 h-4 w-4" aria-hidden="true" />
              Login
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/">
              <Home className="mr-2 h-4 w-4" aria-hidden="true" />
              Back to Home
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
