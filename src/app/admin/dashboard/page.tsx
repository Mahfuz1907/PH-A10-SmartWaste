"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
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
  Banknote,
  CalendarCheck,
  ChartColumn,
  CircleCheck,
  ClipboardList,
  Clock,
  HardHat,
  MapPin,
  Recycle,
  Scale,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getAdminOverview, type AdminOverview } from "@/lib/actions/admin";
import type { CollectionRequest } from "@/lib/actions/request";
import { cn } from "@/lib/utils";

const CHART_COLORS = ["#059669", "#0d9488", "#65a30d", "#d97706", "#0284c7", "#7c3aed"];
const RECYCLED_COLORS = ["#059669", "#d97706"];

interface KpiCard {
  icon: LucideIcon;
  label: string;
  value: string;
}

function formatNumber(value: number | undefined): string {
  return (value ?? 0).toLocaleString();
}

function formatMoney(value: number | undefined): string {
  return `৳${(value ?? 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatKg(value: number | undefined): string {
  return `${(value ?? 0).toLocaleString(undefined, {
    maximumFractionDigits: 1,
  })} kg`;
}

function ChartEmptyState() {
  return (
    <div className="flex h-[240px] flex-col items-center justify-center gap-2 text-center text-muted-foreground">
      <ChartColumn className="h-8 w-8" aria-hidden="true" />
      <p className="text-sm font-medium">No data available yet</p>
      <p className="max-w-xs text-xs">
        Data will appear here once collection requests are recorded.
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
      <CardContent>
        {empty ? (
          <ChartEmptyState />
        ) : (
          <div className="h-[280px] w-full">{children}</div>
        )}
      </CardContent>
    </Card>
  );
}

function customerDisplayName(request: CollectionRequest): string {
  const customer = request.customer;
  if (customer && typeof customer === "object") {
    return customer.fullName || customer.name || request.customerName || "—";
  }
  return request.customerName || "—";
}

function areaDisplay(request: CollectionRequest): string {
  const area = request.area;
  if (area && typeof area === "object") {
    return area.city ? `${area.name} · ${area.city}` : area.name;
  }
  return "—";
}

function categoryDisplay(request: CollectionRequest): string {
  const category = request.category;
  return category && typeof category === "object" ? category.name : "—";
}

function operatorDisplay(request: CollectionRequest): string {
  const operator = request.operator;
  if (operator && typeof operator === "object") {
    return operator.fullName || operator.name || "Unassigned";
  }
  return "Unassigned";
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

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const QUICK_ACTIONS: { href: string; label: string; description: string; icon: LucideIcon }[] = [
  { href: "/admin/requests", label: "Requests", description: "Review pickups", icon: ClipboardList },
  { href: "/admin/operators", label: "Operators", description: "Manage collectors", icon: Users },
  { href: "/admin/areas", label: "Areas", description: "Service coverage", icon: MapPin },
  { href: "/admin/categories", label: "Categories", description: "Waste types & pricing", icon: Tags },
];

export default function AdminDashboardPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const overview = await getAdminOverview();
      setData(overview);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "Failed to load overview."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (isLoading) {
    return (
      <section className="space-y-6" aria-label="Loading overview">
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 9 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-28 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-72 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <span className="sr-only">Loading overview…</span>
      </section>
    );
  }

  if (error) {
    return (
      <section>
        <h1 className="text-3xl font-bold">Admin Overview</h1>
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load overview</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadOverview()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  const summary = data?.summary;
  const charts = data?.charts;
  const recentRequests = data?.recentRequests ?? [];

  const kpiCards: KpiCard[] = [
    { icon: Users, label: "Total Customers", value: formatNumber(summary?.totalCustomers) },
    { icon: HardHat, label: "Total Operators", value: formatNumber(summary?.totalOperators) },
    { icon: ClipboardList, label: "Total Requests", value: formatNumber(summary?.totalRequests) },
    { icon: Clock, label: "Pending Requests", value: formatNumber(summary?.pendingRequests) },
    { icon: CalendarCheck, label: "Scheduled Pickups", value: formatNumber(summary?.scheduledPickups) },
    { icon: CircleCheck, label: "Completed Requests", value: formatNumber(summary?.completedRequests) },
    { icon: Scale, label: "Waste Collected", value: formatKg(summary?.totalWasteCollected) },
    { icon: Recycle, label: "Recycled Waste", value: formatKg(summary?.totalRecycledWaste) },
    { icon: Banknote, label: "Total Revenue", value: formatMoney(summary?.totalRevenue) },
  ];

  const monthlyRequests = charts?.monthlyRequests ?? [];
  const monthlyRevenue = charts?.monthlyRevenue ?? [];
  const wasteByCategory = (charts?.wasteByCategory ?? []).filter((point) => point.weightKg > 0);
  const recycledVsNonRecycled = (charts?.recycledVsNonRecycled ?? []).filter(
    (point) => point.value > 0
  );
  const statusDistribution = charts?.statusDistribution ?? [];

  return (
    <section className="min-w-0 space-y-6">
      {/* Heading */}
      <div>
        <h1 className="text-3xl font-bold">Admin Overview</h1>
        <p className="mt-2 text-muted-foreground">
          Platform performance at a glance — requests, waste, and revenue.
        </p>
      </div>

      {/* Summary KPI cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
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

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex items-center gap-3 rounded-xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:border-emerald-600/30 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{action.label}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {action.description}
                </span>
              </span>
            </Link>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Monthly Collection Requests"
          description="Requests created over the last 6 months"
          empty={monthlyRequests.length === 0 || monthlyRequests.every((p) => p.requests === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={monthlyRequests} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <Tooltip formatter={(value) => [`${Number(value)} requests`, "Requests"]} />
              <Bar dataKey="requests" name="Requests" fill="#059669" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Monthly Revenue"
          description="Paid collection revenue over the last 6 months"
          empty={monthlyRevenue.length === 0 || monthlyRevenue.every((p) => p.revenue === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyRevenue} margin={{ top: 8, right: 12, left: -4, bottom: 0 }}>
              <defs>
                <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#0d9488" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
              <YAxis
                tick={{ fontSize: 12 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(value: number | string) => `৳${Number(value).toLocaleString()}`}
              />
              <Tooltip
                formatter={(value) => [
                  `৳${Number(value).toLocaleString(undefined, { maximumFractionDigits: 2 })}`,
                  "Revenue",
                ]}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                name="Revenue"
                stroke="#0d9488"
                strokeWidth={2}
                fill="url(#revenueFill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard
          title="Waste Category Distribution"
          description="Completed waste weight by category"
          empty={wasteByCategory.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={wasteByCategory}
                dataKey="weightKg"
                nameKey="category"
                innerRadius={55}
                outerRadius={95}
                paddingAngle={2}
              >
                {wasteByCategory.map((entry, index) => (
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
          title="Recycled vs Non-Recycled Waste"
          description="Share of completed waste that was recycled"
          empty={recycledVsNonRecycled.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={recycledVsNonRecycled}
                dataKey="value"
                nameKey="name"
                innerRadius={55}
                outerRadius={95}
                paddingAngle={2}
              >
                {recycledVsNonRecycled.map((entry, index) => (
                  <Cell
                    key={entry.name}
                    fill={RECYCLED_COLORS[index % RECYCLED_COLORS.length]}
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
          title="Collection Request Status Distribution"
          description="Requests grouped by current status"
          className="lg:col-span-2"
          empty={statusDistribution.every((point) => point.count === 0)}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={statusDistribution}
              layout="vertical"
              margin={{ top: 8, right: 16, left: 8, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} axisLine={false} tickLine={false} />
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
              <Bar dataKey="count" name="Requests" fill="#0d9488" radius={[0, 6, 6, 0]} barSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* Recent requests */}
      <Card className="shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent Requests</CardTitle>
            <CardDescription className="mt-1">
              Latest collection requests across the platform.
            </CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm" className="shrink-0 gap-1.5">
            <Link href="/admin/requests">
              View All
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentRequests.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No collection requests yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[720px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Operator</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentRequests.map((request) => (
                    <TableRow key={request._id}>
                      <TableCell className="font-mono text-sm font-medium">
                        {request.requestNumber}
                      </TableCell>
                      <TableCell>{customerDisplayName(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">{areaDisplay(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">{categoryDisplay(request)}</TableCell>
                      <TableCell>
                        <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
                          {formatLabel(request.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{operatorDisplay(request)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
