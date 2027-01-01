import Link from "next/link";
import { Compass, Home, LayoutDashboard } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function NotFoundPage() {
  return (
    <section className="container flex min-h-[65vh] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md text-center shadow-lg">
        <CardHeader className="items-center">
          <span className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <Compass className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            404 Error
          </p>
          <CardTitle className="text-2xl font-bold tracking-tight">
            Page not found
          </CardTitle>
          <CardDescription>
            The page you are looking for doesn&apos;t exist or may have been
            moved.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button
            asChild
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Link href="/">
              <Home className="mr-2 h-4 w-4" aria-hidden="true" />
              Back to Home
            </Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/dashboard">
              <LayoutDashboard className="mr-2 h-4 w-4" aria-hidden="true" />
              Go to Dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </section>
  );
}
