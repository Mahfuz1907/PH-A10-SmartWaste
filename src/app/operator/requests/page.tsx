"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ClipboardList } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
  getOperatorRequests,
  type OperatorAssignedRequest,
} from "@/lib/actions/operator-dashboard";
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

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

function customerDisplayName(request: OperatorAssignedRequest): string {
  const customer = request.customer;
  if (customer && typeof customer === "object") {
    return customer.fullName || customer.name || request.customerName || "—";
  }
  return request.customerName || "—";
}

function customerPhone(request: OperatorAssignedRequest): string | null {
  const customer = request.customer;
  if (customer && typeof customer === "object" && customer.phone) {
    return customer.phone;
  }
  return request.customerPhone || null;
}

function areaDisplay(request: OperatorAssignedRequest): string {
  const area = request.area;
  if (area && typeof area === "object") {
    return area.city ? `${area.name} · ${area.city}` : area.name;
  }
  return "—";
}

function categoriesDisplay(request: OperatorAssignedRequest): string {
  if (request.items && request.items.length > 0) {
    const names = request.items.map((item) => item.categoryName).filter(Boolean);
    if (names.length > 0) {
      return names.length > 2 ? `${names.slice(0, 2).join(", ")} +${names.length - 2} more` : names.join(", ");
    }
  }
  const category = request.category;
  return category && typeof category === "object" ? category.name : "—";
}

export default function OperatorRequestsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [requests, setRequests] = useState<OperatorAssignedRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      const data = await getOperatorRequests(userId);
      setRequests(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to load your assigned requests."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadRequests();
  }, [loadRequests, userId]);

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading assigned requests">
        <div className="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <span className="sr-only">Loading assigned requests…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0">
      <h1 className="text-3xl font-bold">My Assigned Requests</h1>
      <p className="mt-2 text-muted-foreground">
        Collection requests assigned to you by the admin team.
      </p>

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load assigned requests</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadRequests()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : requests.length === 0 ? (
        <Card className="mt-8 border-dashed shadow-none">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
              <ClipboardList className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-semibold">No assigned requests yet</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              When the admin approves a pickup and assigns it to you, it will
              appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-base font-semibold">Assigned Requests</h2>
            <Badge variant="secondary">{requests.length}</Badge>
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table className="min-w-[920px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Request #</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Pickup Address</TableHead>
                  <TableHead>Preferred Date</TableHead>
                  <TableHead>Waste Categories</TableHead>
                  <TableHead>Est. Weight</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.map((request) => (
                  <TableRow key={request._id}>
                    <TableCell>
                      <span className="block font-mono text-sm font-semibold">
                        {request.requestNumber}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {formatDate(request.createdAt)}
                      </span>
                    </TableCell>
                    <TableCell>
                      <span className="block font-medium">{customerDisplayName(request)}</span>
                      {customerPhone(request) ? (
                        <span className="block text-xs text-muted-foreground">
                          {customerPhone(request)}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <span className="block max-w-[220px] truncate">{request.address}</span>
                      <span className="block text-xs text-muted-foreground">
                        {areaDisplay(request)}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="block">{formatDate(request.preferredDate)}</span>
                      {request.preferredTimeSlot ? (
                        <span className="block text-xs text-muted-foreground">
                          {request.preferredTimeSlot}
                        </span>
                      ) : null}
                    </TableCell>
                    <TableCell>{categoriesDisplay(request)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {Number(request.estimatedWeightKg).toFixed(1)} kg
                    </TableCell>
                    <TableCell>
                      <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
                        {formatLabel(request.status)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button asChild variant="ghost" size="sm" className="gap-1.5">
                          <Link href={`/operator/requests/${request._id}`}>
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
        </div>
      )}
    </section>
  );
}
