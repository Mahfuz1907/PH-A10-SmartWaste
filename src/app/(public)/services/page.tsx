"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Loader2, Recycle } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getCategories, type Category } from "@/lib/actions/category";
import { cn } from "@/lib/utils";

export default function ServicesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCategories({ activeOnly: true });
      setCategories(data.filter((category) => category.isActive === true));
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to load services. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  return (
    <section className="container py-12 sm:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Our Services
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Scheduled waste collection &amp; recycling
        </h1>
        <p className="mt-4 text-muted-foreground">
          Choose a waste category, schedule a doorstep pickup, and track your
          collection from request to recycling. Rates are based on the weight
          collected.
        </p>
      </div>

      {isLoading ? (
        <div className="mt-12 flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-hidden="true" />
          <p className="text-sm">Loading available services…</p>
        </div>
      ) : error ? (
        <Alert variant="destructive" className="mx-auto mt-12 max-w-lg">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Failed to load services</AlertTitle>
          <AlertDescription>
            <p>{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() => void loadCategories()}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : categories.length === 0 ? (
        <Card className="mx-auto mt-12 max-w-lg border-dashed shadow-none">
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <Recycle className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <p className="mt-4 font-semibold">No active services yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Collection categories will appear here once they are available.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((category) => (
            <Card
              key={category._id}
              className="flex h-full flex-col overflow-hidden shadow-sm transition-shadow hover:shadow-md"
            >
              <div className="relative aspect-[16/9] w-full overflow-hidden bg-emerald-50 dark:bg-emerald-950/40">
                {category.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={category.imageUrl}
                    alt={category.name}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-emerald-600 dark:text-emerald-400">
                    <Recycle className="h-12 w-12" aria-hidden="true" />
                  </div>
                )}
              </div>
              <CardHeader className="pb-3">
                <CardTitle className="text-xl">{category.name}</CardTitle>
                <CardDescription className="line-clamp-3">
                  {category.description || "Doorstep collection and recycling."}
                </CardDescription>
              </CardHeader>
              <CardContent className="pb-4">
                {category.pricePerKg != null ? (
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    )}
                  >
                    ৳{Number(category.pricePerKg).toFixed(2)} / kg
                  </span>
                ) : null}
              </CardContent>
              <CardFooter className="mt-auto pt-0">
                <Button asChild className="w-full bg-emerald-600 text-white hover:bg-emerald-700">
                  <Link href="/dashboard/request-pickup">
                    Request Pickup
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}
