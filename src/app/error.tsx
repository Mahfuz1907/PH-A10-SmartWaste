"use client";

import { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled route error:", error);
  }, [error]);

  return (
    <section className="container flex min-h-[65vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center shadow-lg">
        <CardHeader className="items-center">
          <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertTriangle className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold uppercase tracking-wider text-destructive">
            Something went wrong
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Unexpected error
          </CardTitle>
          <CardDescription>
            We hit an unexpected issue while loading this page. Please try again
            or return home.
          </CardDescription>
          {error.digest ? (
            <p className="mt-1 font-mono text-xs text-muted-foreground">
              Reference: {error.digest}
            </p>
          ) : null}
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            type="button"
            onClick={() => reset()}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <RotateCcw className="mr-2 h-4 w-4" aria-hidden="true" />
            Try Again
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
