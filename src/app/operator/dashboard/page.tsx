"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  CalendarCheck,
  ChartColumn,
  CircleCheck,
  ClipboardList,
  Inbox,
  Truck,
  type LucideIcon,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";
import { getOperatorOverview, type OperatorOverview } from "@/lib/actions/operator-dashboard";
import { cn } from "@/lib/utils";

const CHART_COLORS = ["#059669", "#0d9488", "#65a30d", "#d97706", "#0284c7", "#7c3aed"];

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function ChartEmptyState() {
  return (
    <div className="flex h-[240px] flex-col items-center justify-center gap-2 text-center text-muted-foreground">
      <ChartColumn className="h-8 w-8" aria-hidden="true" />
      <p className="text-sm font-medium">No data available yet</p>
      <p className="max-w-xs text-xs">
        Statistics will appear here once requests are assigned to you.
      </p>
    </div>
  );
}

function ChartCard({
  title,
  description,
  empty,
  className,
  children,
}: {
  title: string;
  description: string;
  empty: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn("shadow-sm", className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{empty ? <ChartEmptyState /> : <div className="h-[280px] w-full">{children}</div>}</CardContent>
    </Card>
  );
}

interface KpiCard {
  icon: LucideIcon;
  label: string;
  value: string;
}

export default function OperatorDashboardPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [overview, setOverview] = useState<OperatorOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const data = await getOperatorOverview(userId);
      setOverview(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "Failed to load your overview."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadOverview();
  }, [loadOverview, userId]);

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading operator dashboard">
        <div className="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-28 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-72 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <span className="sr-only">Loading your dashboard…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  const summary = overview?.summary;
  const charts = overview?.charts;

  const kpiCards: KpiCard[] = [
    {
      icon: ClipboardList,
      label: "Total Assigned Requests",
      value: (summary?.totalAssigned ?? 0).toLocaleString(),
    },
    {
      icon: Inbox,
      label: "New Assigned Requests",
      value: (summary?.newAssigned ?? 0).toLocaleString(),
    },
    {
      icon: CalendarCheck,
      label: "Scheduled Pickups",
      value: (summary?.scheduledPickups ?? 0).toLocaleString(),
    },
    {
      icon: Truck,
      label: "Collected Requests",
      value: (summary?.collectedRequests ?? 0).toLocaleString(),
    },
    {
      icon: CircleCheck,
      label: "Completed Requests",
      value: (summary?.completedRequests ?? 0).toLocaleString(),
    },
  ];

  const collectionStatistics = charts?.collectionStatistics ?? [];
  const wasteCategoryDistribution = charts?.wasteCategoryDistribution ?? [];
  const totalCollectedWeight = charts?.totalCollectedWeight ?? [];

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Operator Dashboard</h1>
          <p className="mt-2 text-muted-foreground">
            Your assigned pickups, collection activity, and waste stats.
          </p>
        </div>
        <Button asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
          <Link href="/operator/requests">
            View Assigned Requests
            <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
      </div>

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load your overview</AlertTitle>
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
          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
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

          {/* Charts */}
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ChartCard
              title="Collection Statistics"
              description="Your assigned requests grouped by status"
              empty={collectionStatistics.every((point) => point.count === 0)}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={collectionStatistics}
                  layout="vertical"
                  margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="status"
                    width={110}
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: string) => formatLabel(value)}
                  />
                  <Tooltip formatter={(value) => [`${Number(value)} requests`, "Requests"]} />
                  <Bar dataKey="count" name="Requests" fill="#059669" radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Waste Category Distribution"
              description="Estimated waste weight by category across your assigned requests"
              empty={wasteCategoryDistribution.length === 0}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={wasteCategoryDistribution}
                    dataKey="weightKg"
                    nameKey="category"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {wasteCategoryDistribution.map((entry, index) => (
                      <Cell
                        key={entry.category}
                        fill={CHART_COLORS[index % CHART_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value, name) => [`${Number(value).toFixed(1)} kg`, String(name)]}
                  />
                  <Legend formatter={(value: string) => value} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard
              title="Total Collected Waste Weight"
              description="Completed collection weight over the last 6 months"
              className="lg:col-span-2"
              empty={totalCollectedWeight.every((point) => point.weightKg === 0)}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={totalCollectedWeight} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
                  <defs>
                    <linearGradient id="collectedWeightFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#059669" stopOpacity={0.05} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(value: number | string) => `${Number(value).toLocaleString()} kg`}
                  />
                  <Tooltip
                    formatter={(value) => [`${Number(value).toFixed(1)} kg`, "Collected"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="weightKg"
                    name="Collected weight"
                    stroke="#059669"
                    strokeWidth={2}
                    fill="url(#collectedWeightFill)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}
    </section>
  );
}
