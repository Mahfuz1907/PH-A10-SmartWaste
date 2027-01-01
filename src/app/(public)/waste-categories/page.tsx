"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Loader2,
  Recycle,
  X,
} from "lucide-react";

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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getCategories, type Category } from "@/lib/actions/category";
import { cn } from "@/lib/utils";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Derive accepted-item examples directly from a category's description. */
function acceptedExamples(category: Category): string[] {
  const description = (category.description || "").trim();
  if (!description) return [];

  const seen = new Set<string>();
  return description
    .split(/[,;]|\band\b/i)
    .map((part) => part.trim().replace(/\s+/g, " "))
    .filter((part) => part.length > 2 && !/^(free of|with|without)/i.test(part))
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .filter((part) => {
      const key = part.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6);
}

/** Match Footer `?category=` slugs (and category ids/names) against live data. */
function categoryMatchesParam(category: Category, param: string): boolean {
  const normalized = param.trim().toLowerCase();
  const slug = slugify(param);
  if (!normalized) return false;
  if (String(category._id).toLowerCase() === normalized) return true;

  const nameSlug = slugify(category.name || "");
  if (nameSlug && (nameSlug === slug || nameSlug.includes(slug) || slug.includes(nameSlug))) {
    return true;
  }

  const haystack = `${category.name || ""} ${category.description || ""}`.toLowerCase();
  const keywords: Record<string, RegExp> = {
    plastic: /plastic|pet\b|hdpe/i,
    organic: /organic|food|compost|yard|garden/i,
    paper: /paper|cardboard|carton/i,
    "paper-cardboard": /paper|cardboard|carton/i,
    metal: /metal|alumin|steel|tin\b|can\b|foil/i,
    "metal-scrap": /metal|alumin|steel|tin\b|can\b|foil/i,
    ewaste: /e-waste|electronic|charger|cable|keyboard|computer/i,
    "e-waste": /e-waste|electronic|charger|cable|keyboard|computer/i,
    glass: /glass|jar/i,
  };
  return keywords[slug]?.test(haystack) ?? false;
}

function CategoryImage({ category }: { category: Category }) {
  if (category.imageUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={category.imageUrl}
        alt={category.name}
        className="h-full w-full object-cover"
        loading="lazy"
      />
    );
  }
  return (
    <div className="flex h-full w-full items-center justify-center text-emerald-600 dark:text-emerald-400">
      <Recycle className="h-12 w-12" aria-hidden="true" />
    </div>
  );
}

function WasteCategoriesContent() {
  const searchParams = useSearchParams();
  const categoryParam = searchParams.get("category") || "";

  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<Category | null>(null);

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
          : "Failed to load waste categories. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const visibleCategories = useMemo(
    () =>
      categoryParam
        ? categories.filter((category) => categoryMatchesParam(category, categoryParam))
        : categories,
    [categories, categoryParam]
  );

  return (
    <section className="container py-12 sm:py-16">
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-sm font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Waste Categories
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
          Know what you can recycle
        </h1>
        <p className="mt-4 text-muted-foreground">
          Browse the materials we collect, check accepted examples and rates,
          then book a pickup for the categories you need.
        </p>
      </div>

      {categoryParam ? (
        <div className="mx-auto mt-8 flex max-w-2xl flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-50 px-4 py-3 text-sm dark:bg-emerald-950/40">
          <span>
            {visibleCategories.length > 0
              ? `Showing ${visibleCategories.length} categor${visibleCategories.length === 1 ? "y" : "ies"} matching “${categoryParam}”.`
              : `No active categories match “${categoryParam}”.`}
          </span>
          <Button asChild variant="outline" size="sm">
            <Link href="/waste-categories">
              <X className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
              Show all
            </Link>
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div className="mt-12 flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-hidden="true" />
          <p className="text-sm">Loading waste categories…</p>
        </div>
      ) : error ? (
        <Alert variant="destructive" className="mx-auto mt-12 max-w-lg">
          <AlertCircle className="h-4 w-4" aria-hidden="true" />
          <AlertTitle>Failed to load categories</AlertTitle>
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
      ) : visibleCategories.length === 0 ? (
        <Card className="mx-auto mt-12 max-w-lg border-dashed shadow-none">
          <CardContent className="flex flex-col items-center px-6 py-12 text-center">
            <Recycle className="h-10 w-10 text-muted-foreground" aria-hidden="true" />
            <p className="mt-4 font-semibold">
              {categoryParam ? "No matching categories" : "No active categories yet"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {categoryParam
                ? "Try another category or browse all available waste types."
                : "Categories will appear here once they are available."}
            </p>
            {categoryParam ? (
              <Button asChild variant="outline" size="sm" className="mt-4">
                <Link href="/waste-categories">View all categories</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : (
        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCategories.map((category) => {
            const examples = acceptedExamples(category);
            const isHighlighted = Boolean(categoryParam);
            return (
              <Card
                key={category._id}
                className={cn(
                  "flex h-full flex-col overflow-hidden shadow-sm transition-shadow hover:shadow-md",
                  isHighlighted && "ring-2 ring-emerald-500/60"
                )}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-emerald-50 dark:bg-emerald-950/40">
                  <CategoryImage category={category} />
                </div>
                <CardHeader className="pb-3">
                  <CardTitle className="text-xl">{category.name}</CardTitle>
                  <CardDescription className="line-clamp-3">
                    {category.description || "Doorstep collection and recycling."}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 pb-4 text-sm">
                  {examples.length > 0 ? (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        Accepted examples
                      </p>
                      <ul className="mt-1.5 flex flex-wrap gap-1.5">
                        {examples.map((example) => (
                          <li
                            key={example}
                            className="rounded-full border bg-muted/40 px-2.5 py-0.5 text-xs text-foreground"
                          >
                            {example}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {category.pricePerKg != null ? (
                    <p className="font-semibold text-emerald-700 dark:text-emerald-400">
                      ৳{Number(category.pricePerKg).toFixed(2)} / kg
                    </p>
                  ) : null}
                </CardContent>
                <CardFooter className="mt-auto flex gap-2 pt-0">
                  <Button
                    type="button"
                    variant="outline"
                    className="flex-1"
                    onClick={() => setSelectedCategory(category)}
                  >
                    Details
                  </Button>
                  <Button
                    asChild
                    className="flex-1 bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    <Link href="/dashboard/request-pickup">
                      Request Pickup
                      <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </CardFooter>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog
        open={Boolean(selectedCategory)}
        onOpenChange={(open) => {
          if (!open) setSelectedCategory(null);
        }}
      >
        {selectedCategory ? (
          <DialogContent className="max-w-lg overflow-hidden p-0">
            <div className="aspect-[16/8] w-full bg-emerald-50 dark:bg-emerald-950/40">
              <CategoryImage category={selectedCategory} />
            </div>
            <div className="px-6 pb-6 pt-5">
              <DialogHeader>
                <DialogTitle className="text-2xl">{selectedCategory.name}</DialogTitle>
                <DialogDescription className="text-sm">
                  {selectedCategory.description || "Doorstep collection and recycling."}
                </DialogDescription>
              </DialogHeader>

              <div className="mt-5 space-y-4 text-sm">
                {acceptedExamples(selectedCategory).length > 0 ? (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Accepted waste examples
                    </p>
                    <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                      {acceptedExamples(selectedCategory).map((example) => (
                        <li key={example} className="flex items-center gap-2">
                          <span
                            className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-600"
                            aria-hidden="true"
                          />
                          {example}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {selectedCategory.pricePerKg != null ? (
                  <div className="flex items-center justify-between rounded-lg bg-muted/40 px-4 py-3">
                    <span className="text-muted-foreground">Collection rate</span>
                    <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                      ৳{Number(selectedCategory.pricePerKg).toFixed(2)} / kg
                    </span>
                  </div>
                ) : null}

                <p className="text-xs text-muted-foreground">
                  Final fees are confirmed after weighing at collection. Hazardous,
                  medical, and sharp items require a specialised service and are
                  not accepted in regular pickups.
                </p>
              </div>

              <DialogFooter className="mt-6">
                <Button asChild className="w-full bg-emerald-600 text-white hover:bg-emerald-700">
                  <Link href="/dashboard/request-pickup">
                    Request Pickup
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        ) : null}
      </Dialog>
    </section>
  );
}

export default function WasteCategoriesPage() {
  return (
    <Suspense
      fallback={
        <section className="container flex flex-col items-center gap-3 py-20 text-muted-foreground">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-600" aria-hidden="true" />
          <p className="text-sm">Loading waste categories…</p>
        </section>
      }
    >
      <WasteCategoriesContent />
    </Suspense>
  );
}
