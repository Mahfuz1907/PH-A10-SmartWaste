"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardList, Loader2, Search } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/lib/auth-client";
import {
  getCustomerRequests,
  type CustomerCollectionRequest,
} from "@/lib/actions/customer";
import { REQUEST_STATUSES } from "@/lib/actions/request";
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

function categoryDisplay(request: CustomerCollectionRequest): string {
  const firstItem = request.items?.[0];
  const name =
    firstItem?.categoryName ||
    (request.category && typeof request.category === "object"
      ? request.category.name
      : "Waste collection");
  const extra = (request.items?.length ?? 0) > 1 ? ` +${(request.items?.length ?? 0) - 1} more` : "";
  return `${name}${extra}`;
}

function areaDisplay(request: CustomerCollectionRequest): string {
  const area = request.area;
  if (area && typeof area === "object") {
    return area.city ? `${area.name} · ${area.city}` : area.name;
  }
  return "—";
}

export default function MyRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [requests, setRequests] = useState<CustomerCollectionRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const loadRequests = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCustomerRequests(userId, {
        search: search.trim() || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        sort: sortOrder,
      });
      setRequests(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "Failed to load your requests."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId, search, statusFilter, sortOrder]);

  // Debounced server-side search/filter/sort.
  useEffect(() => {
    if (!userId) return;
    const timeout = setTimeout(() => {
      void loadRequests();
    }, 350);
    return () => clearTimeout(timeout);
  }, [loadRequests, userId]);

  const isFiltered =
    search.trim() !== "" || statusFilter !== "all" || sortOrder !== "desc";

  if (isPending || (isLoading && requests.length === 0)) {
    return (
      <section aria-label="Loading your requests">
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <span className="sr-only">Loading your requests…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">My Requests</h1>
          <p className="mt-2 text-muted-foreground">
            Track the status of all your waste collection requests.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
          ) : null}
          <Button asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
            <Link href="/dashboard/request-pickup">New Request</Link>
          </Button>
        </div>
      </div>

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load your requests</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadRequests()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="mt-6">
          {/* Search + filters */}
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by request number…"
                aria-label="Search requests"
                className="pl-9"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full lg:w-[190px]" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {REQUEST_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {formatLabel(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select
              value={sortOrder}
              onValueChange={(value) => setSortOrder(value as "asc" | "desc")}
            >
              <SelectTrigger className="w-full lg:w-[190px]" aria-label="Sort by request date">
                <SelectValue placeholder="Sort by date" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Newest first</SelectItem>
                <SelectItem value="asc">Oldest first</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-base font-semibold">Collection Requests</h2>
            <Badge variant="secondary">{requests.length}</Badge>
          </div>

          {requests.length === 0 ? (
            isFiltered ? (
              <Card className="border-dashed shadow-none">
                <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                  <h3 className="font-semibold">No requests match your filters</h3>
                  <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                    Try a different request number, status, or sort order.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-5"
                    onClick={() => {
                      setSearch("");
                      setStatusFilter("all");
                      setSortOrder("desc");
                    }}
                  >
                    Clear filters
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="border-dashed shadow-none">
                <CardContent className="flex flex-col items-center px-6 py-12 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                    <ClipboardList className="h-6 w-6" aria-hidden="true" />
                  </span>
                  <h3 className="mt-4 font-semibold">No collection requests yet</h3>
                  <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                    When you schedule a waste pickup, it will appear here for
                    tracking.
                  </p>
                  <Button asChild className="mt-5 bg-emerald-600 text-white hover:bg-emerald-700">
                    <Link href="/dashboard/request-pickup">Request Waste Collection</Link>
                  </Button>
                </CardContent>
              </Card>
            )
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table className="min-w-[860px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request #</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Est. Weight</TableHead>
                    <TableHead>Est. Fee</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {requests.map((request) => (
                    <TableRow key={request._id}>
                      <TableCell className="font-mono text-sm font-semibold">
                        {request.requestNumber}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        {formatDate(request.createdAt)}
                      </TableCell>
                      <TableCell>{categoryDisplay(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">{areaDisplay(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {Number(request.estimatedWeightKg).toFixed(1)} kg
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-medium">
                        ৳{Number(request.estimatedPrice).toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
                          {formatLabel(request.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end">
                          <Button asChild variant="ghost" size="sm" className="gap-1.5">
                            <Link href={`/dashboard/requests/${request._id}`}>
                              View Details
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
