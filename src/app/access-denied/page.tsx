import type { Metadata } from "next";
import Link from "next/link";
import { Home, LayoutDashboard, ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const metadata: Metadata = {
  title: "Access Denied",
};

export default function AccessDeniedPage() {
  return (
    <section className="container flex min-h-[65vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center shadow-lg">
        <CardHeader className="items-center">
          <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold uppercase tracking-wider text-destructive">
            403 Forbidden
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Access denied
          </CardTitle>
          <CardDescription>
            You don&apos;t have permission to access this area with your current
            account role.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            asChild
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Link href="/dashboard">
              <LayoutDashboard className="mr-2 h-4 w-4" aria-hidden="true" />
              My Dashboard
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
