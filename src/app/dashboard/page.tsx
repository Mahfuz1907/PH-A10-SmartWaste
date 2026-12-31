"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Banknote,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  Clock,
  Recycle,
  Scale,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";
import {
  getCustomerOverview,
  type CustomerOverview,
} from "@/lib/actions/customer";
import { cn } from "@/lib/utils";

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function statusBadgeClass(status: string): string {
  switch (status) {
    case "COMPLETED":
      return "border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90";
    case "APPROVED":
      return "border-transparent bg-teal-600 text-white hover:bg-teal-600/90";
    case "IN_PROGRESS":
      return "border-transparent bg-sky-600 text-white hover:bg-sky-600/90";
    case "REJECTED":
      return "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";
    case "PENDING":
      return "border-transparent bg-amber-500 text-white hover:bg-amber-500/90";
    default:
      return "";
  }
}

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

interface KpiCard {
  icon: LucideIcon;
  label: string;
  value: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [overview, setOverview] = useState<CustomerOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Customer area requires a logged-in (Better Auth) session.
  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const loadOverview = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCustomerOverview(userId);
      setOverview(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to load your dashboard overview."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadOverview();
  }, [loadOverview]);

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading your dashboard">
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-28 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading your dashboard…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  const summary = overview?.summary;
  const recentRequests = overview?.recentRequests ?? [];
  const statusOverview = overview?.statusOverview ?? [];
  const maxStatusCount = Math.max(...statusOverview.map((point) => point.count), 0);
  const totalStatusCount = statusOverview.reduce((sum, point) => sum + point.count, 0);

  const kpiCards: KpiCard[] = [
    {
      icon: ClipboardList,
      label: "Total Requests",
      value: (summary?.totalRequests ?? 0).toLocaleString(),
    },
    {
      icon: Clock,
      label: "Pending Requests",
      value: (summary?.pendingRequests ?? 0).toLocaleString(),
    },
    {
      icon: CalendarCheck,
      label: "Scheduled Pickups",
      value: (summary?.scheduledPickups ?? 0).toLocaleString(),
    },
    {
      icon: CircleCheck,
      label: "Completed Collections",
      value: (summary?.completedCollections ?? 0).toLocaleString(),
    },
    {
      icon: Scale,
      label: "Waste Collected",
      value: `${(summary?.totalWasteCollected ?? 0).toLocaleString(undefined, {
        maximumFractionDigits: 1,
      })} kg`,
    },
    {
      icon: Banknote,
      label: "Total Amount Paid",
      value: `৳${(summary?.totalAmountPaid ?? 0).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`,
    },
  ];

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Track your pickup requests, waste collected, and payments.
          </p>
        </div>
        <Button asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
          <Link href="/dashboard/request-pickup">
            <Truck className="mr-2 h-4 w-4" aria-hidden="true" />
            Request Waste Collection
          </Link>
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load your dashboard</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadOverview()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {/* Summary cards */}
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {kpiCards.map((card) => {
              const Icon = card.icon;
              return (
                <Card key={card.label} className="shadow-sm">
                  <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                    <CardTitle className="text-sm font-medium text-muted-foreground">
                      {card.label}
                    </CardTitle>
                    <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-bold tracking-tight">{card.value}</p>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-5">
            {/* Status overview */}
            <Card className="shadow-sm lg:col-span-2">
              <CardHeader>
                <CardTitle>Request Status Overview</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {totalStatusCount === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">
                    No requests yet — your status breakdown will appear here.
                  </p>
                ) : (
                  statusOverview.map((point) => (
                    <div key={point.status}>
                      <div className="mb-1 flex items-center justify-between text-sm">
                        <span className="font-medium">{formatLabel(point.status)}</span>
                        <span className="text-muted-foreground">{point.count}</span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-600 transition-all"
                          style={{
                            width: `${
                              maxStatusCount > 0
                                ? Math.max((point.count / maxStatusCount) * 100, point.count > 0 ? 4 : 0)
                                : 0
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Recent requests */}
            <Card className="shadow-sm lg:col-span-3">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle>Recent Collection Requests</CardTitle>
                <Button asChild variant="ghost" size="sm" className="shrink-0 gap-1.5">
                  <Link href="/dashboard/requests">
                    View All
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Link>
                </Button>
              </CardHeader>
              <CardContent>
                {recentRequests.length === 0 ? (
                  <div className="flex flex-col items-center py-8 text-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                      <Recycle className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <p className="mt-4 text-sm font-medium">No collection requests yet</p>
                    <p className="mt-1 max-w-xs text-sm text-muted-foreground">
                      Schedule your first waste pickup and track it here.
                    </p>
                    <Button asChild className="mt-4 bg-emerald-600 text-white hover:bg-emerald-700">
                      <Link href="/dashboard/request-pickup">
                        <Truck className="mr-2 h-4 w-4" aria-hidden="true" />
                        Request Waste Collection
                      </Link>
                    </Button>
                  </div>
                ) : (
                  <ul className="divide-y">
                    {recentRequests.map((request) => {
                      const categoryName =
                        request.category && typeof request.category === "object"
                          ? request.category.name
                          : "Waste collection";
                      const itemCount = request.items?.length ?? 0;
                      return (
                        <li key={request._id} className="flex items-center gap-3 py-3.5">
                          <div className="min-w-0 flex-1">
                            <Link
                              href={`/dashboard/requests/${request._id}`}
                              className="font-mono text-sm font-semibold hover:text-emerald-700 hover:underline dark:hover:text-emerald-300"
                            >
                              {request.requestNumber}
                            </Link>
                            <p className="mt-0.5 truncate text-sm text-muted-foreground">
                              {categoryName}
                              {itemCount > 1 ? ` +${itemCount - 1} more` : ""} ·{" "}
                              {formatDate(request.createdAt)} · ৳
                              {Number(request.estimatedPrice).toFixed(2)}
                            </p>
                          </div>
                          <Badge className={cn("shrink-0 capitalize", statusBadgeClass(request.status))}>
                            {formatLabel(request.status)}
                          </Badge>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}

    </section>
  );
}
