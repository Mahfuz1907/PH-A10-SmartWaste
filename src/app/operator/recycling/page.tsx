"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Recycle } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/lib/auth-client";
import {
  getOperatorRecycling,
  getRecyclingCenters,
  saveOperatorRecycling,
  type OperatorRecyclingRequest,
  type RecyclingCenterSummary,
} from "@/lib/actions/operator-dashboard";
import { cn } from "@/lib/utils";

interface CategoryRow {
  categoryId: string;
  categoryName: string;
  actualWeight: string;
  recyclableWeight: string;
  nonRecyclableWeight: string;
  status: "PENDING" | "PROCESSED";
  notes: string;
}

const NO_CENTER_VALUE = "__none__";
const WEIGHT_TOLERANCE = 0.01;

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function categoriesOf(request: OperatorRecyclingRequest) {
  if (request.items && request.items.length > 0) {
    return request.items.map((item) => {
      const cat = item.category as unknown as
        | string
        | { _id?: string; name?: string }
        | null
        | undefined;
      return {
        categoryId: typeof cat === "string" ? cat : (cat?._id ?? ""),
        categoryName:
          item.categoryName ||
          (cat && typeof cat === "object" ? cat.name : undefined) ||
          "Waste category",
        estimatedWeightKg: item.estimatedWeightKg ?? 0,
        actualWeightKg: (item as { actualWeightKg?: number | null }).actualWeightKg ?? null,
      };
    });
  }
  return [
    {
      categoryId:
        request.category && typeof request.category === "object"
          ? request.category._id
          : "",
      categoryName:
        request.category && typeof request.category === "object"
          ? request.category.name
          : "Waste collection",
      estimatedWeightKg: request.estimatedWeightKg ?? 0,
      actualWeightKg: request.actualWeightKg ?? null,
    },
  ];
}

function buildRows(request: OperatorRecyclingRequest): CategoryRow[] {
  const recordsByCategory = new Map(
    (request.recyclingRecords ?? []).map((record) => [
      typeof record.category === "string" ? record.category : record.category._id,
      record,
    ])
  );

  return categoriesOf(request)
    .filter((entry) => entry.categoryId)
    .map((entry) => {
      const record = recordsByCategory.get(entry.categoryId);
      return {
        categoryId: entry.categoryId,
        categoryName: entry.categoryName,
        actualWeight: String(record?.actualWeight ?? entry.actualWeightKg ?? entry.estimatedWeightKg ?? ""),
        recyclableWeight: String(record?.recyclableWeight ?? ""),
        nonRecyclableWeight: String(record?.nonRecyclableWeight ?? ""),
        status: (record?.status === "PROCESSED" ? "PROCESSED" : "PENDING") as
          | "PENDING"
          | "PROCESSED",
        notes: record?.notes ?? "",
      };
    });
}

function rowSumError(row: CategoryRow): string | null {
  const actual = Number(row.actualWeight);
  const recyclable = Number(row.recyclableWeight);
  const nonRecyclable = Number(row.nonRecyclableWeight);

  if (
    row.actualWeight === "" ||
    row.recyclableWeight === "" ||
    row.nonRecyclableWeight === "" ||
    !Number.isFinite(actual) ||
    !Number.isFinite(recyclable) ||
    !Number.isFinite(nonRecyclable)
  ) {
    return "Enter actual, recyclable and non-recyclable weights.";
  }
  if (actual < 0 || recyclable < 0 || nonRecyclable < 0) {
    return "Weights cannot be negative.";
  }
  if (Math.abs(recyclable + nonRecyclable - actual) > WEIGHT_TOLERANCE) {
    return `Recyclable (${recyclable}) + Non-recyclable (${nonRecyclable}) must equal actual (${actual}).`;
  }
  return null;
}

export default function OperatorRecyclingPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [requests, setRequests] = useState<OperatorRecyclingRequest[]>([]);
  const [centers, setCenters] = useState<RecyclingCenterSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [rows, setRows] = useState<CategoryRow[]>([]);
  const [recyclingCenterId, setRecyclingCenterId] = useState(NO_CENTER_VALUE);
  const [allProcessed, setAllProcessed] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isCompleting, setIsCompleting] = useState(false);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const selectedRequest = useMemo(
    () => requests.find((request) => request._id === selectedRequestId) ?? null,
    [requests, selectedRequestId]
  );

  const loadData = useCallback(
    async (keepSelection = true) => {
      if (!userId) return;
      setIsLoading(true);
      setError(null);
      try {
        const [recyclingRequests, centerData] = await Promise.all([
          getOperatorRecycling(userId),
          getRecyclingCenters(userId).catch(() => [] as RecyclingCenterSummary[]),
        ]);
        setRequests(recyclingRequests);
        setCenters(centerData);
        setSelectedRequestId((prev) => {
          if (keepSelection && prev && recyclingRequests.some((r) => r._id === prev)) {
            return prev;
          }
          return recyclingRequests[0]?._id ?? null;
        });
      } catch (fetchError) {
        setError(
          fetchError instanceof Error
            ? fetchError.message
            : "Failed to load recycling requests."
        );
      } finally {
        setIsLoading(false);
      }
    },
    [userId]
  );

  useEffect(() => {
    if (userId) void loadData(false);
  }, [loadData, userId]);

  // (Re)initialize the sorting rows whenever the selected request changes.
  useEffect(() => {
    if (!selectedRequest) {
      setRows([]);
      setAllProcessed(false);
      return;
    }
    setRows(buildRows(selectedRequest));
    setAllProcessed(Boolean(selectedRequest.allProcessed));
    const firstRecord = selectedRequest.recyclingRecords?.[0];
    const centerId =
      firstRecord?.recyclingCenter && typeof firstRecord.recyclingCenter === "object"
        ? firstRecord.recyclingCenter._id
        : firstRecord?.recyclingCenter
          ? String(firstRecord.recyclingCenter)
          : null;
    setRecyclingCenterId(centerId ?? NO_CENTER_VALUE);
  }, [selectedRequest]);

  const hasRowErrors = rows.some((row) => rowSumError(row) !== null);
  const localAllProcessed =
    rows.length > 0 && rows.every((row) => row.status === "PROCESSED" && !rowSumError(row));
  const canComplete = allProcessed || localAllProcessed;

  function updateRow(categoryId: string, updates: Partial<CategoryRow>) {
    setRows((prev) =>
      prev.map((row) => (row.categoryId === categoryId ? { ...row, ...updates } : row))
    );
  }

  async function handleSaveProcessing() {
    if (!userId || !selectedRequest || isSaving) return;

    const invalidRow = rows.find((row) => rowSumError(row) !== null);
    if (invalidRow) {
      toast.error(
        `${invalidRow.categoryName}: recyclable + non-recyclable must equal actual weight.`
      );
      return;
    }

    setIsSaving(true);
    try {
      const result = await saveOperatorRecycling(userId, {
        requestId: selectedRequest._id,
        records: rows.map((row) => ({
          categoryId: row.categoryId,
          actualWeight: Number(row.actualWeight),
          recyclableWeight: Number(row.recyclableWeight),
          nonRecyclableWeight: Number(row.nonRecyclableWeight),
          recyclingCenterId:
            recyclingCenterId === NO_CENTER_VALUE ? null : recyclingCenterId,
          notes: row.notes,
          status: row.status,
        })),
      });
      toast.success("Recycling records saved successfully");
      setAllProcessed(result.allProcessed);
      await loadData(true);
    } catch (saveError) {
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Failed to save recycling records."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMarkCompleted() {
    if (!userId || !selectedRequest || isCompleting) return;
    setIsCompleting(true);
    try {
      await saveOperatorRecycling(userId, {
        requestId: selectedRequest._id,
        markCompleted: true,
      });
      toast.success("Request marked as COMPLETED");
      setSelectedRequestId(null);
      setRows([]);
      setAllProcessed(false);
      await loadData(false);
    } catch (completeError) {
      toast.error(
        completeError instanceof Error
          ? completeError.message
          : "Failed to complete this request."
      );
    } finally {
      setIsCompleting(false);
    }
  }

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading recycling requests">
        <div className="h-9 w-56 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          <div className="h-80 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
          <div className="h-80 animate-pulse rounded-xl bg-muted lg:col-span-2" aria-hidden="true" />
        </div>
        <span className="sr-only">Loading recycling requests…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0">
      <h1 className="text-3xl font-bold">Waste Sorting &amp; Recycling</h1>
      <p className="mt-2 text-muted-foreground">
        Sort paid collections by category and record recyclable weights.
      </p>

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load recycling requests</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadData(true)}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : requests.length === 0 ? (
        <Card className="mt-8 border-dashed shadow-none">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
              <Recycle className="h-7 w-7" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-lg font-semibold">No paid requests awaiting recycling</h2>
            <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Paid collections assigned to you will appear here for sorting once
              the customer has paid.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
          {/* Eligible requests list */}
          <div className="space-y-3">
            {requests.map((request) => {
              const processedCount = (request.recyclingRecords ?? []).filter(
                (record) => record.status === "PROCESSED"
              ).length;
              const totalCategories = categoriesOf(request).length;
              const isSelected = request._id === selectedRequestId;
              return (
                <button
                  key={request._id}
                  type="button"
                  onClick={() => setSelectedRequestId(request._id)}
                  aria-pressed={isSelected}
                  className={cn(
                    "w-full rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:border-emerald-600/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isSelected && "border-emerald-600 bg-emerald-600/5 ring-1 ring-emerald-600"
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold">
                      {request.requestNumber}
                    </span>
                    <Badge variant="secondary" className="capitalize">
                      {formatLabel(request.status)}
                    </Badge>
                  </span>
                  <span className="mt-1.5 block truncate text-sm text-muted-foreground">
                    {request.customerName}
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    {processedCount}/{totalCategories} categories processed
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sorting form */}
          <Card className="shadow-sm lg:col-span-2">
            <CardHeader>
              <CardTitle>
                Sorting · {selectedRequest?.requestNumber ?? "Select a request"}
              </CardTitle>
              <CardDescription>
                Enter recyclable and non-recyclable weights per category — they
                must add up to the actual collected weight.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!selectedRequest ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Select a paid request from the list to start sorting.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="recyclingCenter">Recycling Center (optional)</Label>
                    <Select
                      value={recyclingCenterId}
                      onValueChange={setRecyclingCenterId}
                      disabled={isSaving || isCompleting}
                    >
                      <SelectTrigger id="recyclingCenter" aria-label="Recycling center">
                        <SelectValue placeholder="Select a recycling center (optional)" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_CENTER_VALUE}>No center selected</SelectItem>
                        {centers.map((center) => (
                          <SelectItem key={center._id} value={center._id}>
                            {center.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {centers.length === 0 ? (
                      <p className="text-xs text-muted-foreground">
                        No active recycling centers are configured yet — you can
                        still save processing records without one.
                      </p>
                    ) : null}
                  </div>

                  {rows.map((row) => {
                    const error = rowSumError(row);
                    const showError = Boolean(error) && row.actualWeight !== "" && row.recyclableWeight !== "" && row.nonRecyclableWeight !== "";
                    return (
                      <div key={row.categoryId} className="space-y-3 rounded-xl border p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold">{row.categoryName}</p>
                          <Badge
                            variant="secondary"
                            className={cn(
                              row.status === "PROCESSED" &&
                                "border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90"
                            )}
                          >
                            {formatLabel(row.status)}
                          </Badge>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div className="space-y-2">
                            <Label htmlFor={`actual-${row.categoryId}`}>Actual Weight (kg)</Label>
                            <Input
                              id={`actual-${row.categoryId}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              placeholder="0.0"
                              value={row.actualWeight}
                              onChange={(event) =>
                                updateRow(row.categoryId, { actualWeight: event.target.value })
                              }
                              disabled={isSaving || isCompleting}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`recyclable-${row.categoryId}`}>
                              Recyclable Weight (kg)
                            </Label>
                            <Input
                              id={`recyclable-${row.categoryId}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              placeholder="0.0"
                              value={row.recyclableWeight}
                              onChange={(event) =>
                                updateRow(row.categoryId, { recyclableWeight: event.target.value })
                              }
                              disabled={isSaving || isCompleting}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`nonrecyclable-${row.categoryId}`}>
                              Non-Recyclable Weight (kg)
                            </Label>
                            <Input
                              id={`nonrecyclable-${row.categoryId}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              placeholder="0.0"
                              value={row.nonRecyclableWeight}
                              onChange={(event) =>
                                updateRow(row.categoryId, {
                                  nonRecyclableWeight: event.target.value,
                                })
                              }
                              disabled={isSaving || isCompleting}
                            />
                          </div>
                        </div>

                        {showError ? (
                          <p className="text-sm text-destructive">{error}</p>
                        ) : !error ? (
                          <p className="flex items-center gap-1.5 text-sm text-emerald-700 dark:text-emerald-300">
                            <Check className="h-4 w-4" aria-hidden="true" />
                            Balanced — recyclable + non-recyclable = actual
                          </p>
                        ) : null}

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="space-y-2">
                            <Label htmlFor={`status-${row.categoryId}`}>Processing Status</Label>
                            <Select
                              value={row.status}
                              onValueChange={(value) =>
                                updateRow(row.categoryId, {
                                  status: value as "PENDING" | "PROCESSED",
                                })
                              }
                              disabled={isSaving || isCompleting}
                            >
                              <SelectTrigger id={`status-${row.categoryId}`} aria-label={`${row.categoryName} processing status`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="PENDING">Pending</SelectItem>
                                <SelectItem value="PROCESSED">Processed</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`notes-${row.categoryId}`}>Notes (optional)</Label>
                            <Input
                              id={`notes-${row.categoryId}`}
                              type="text"
                              placeholder="Processing notes…"
                              value={row.notes}
                              onChange={(event) =>
                                updateRow(row.categoryId, { notes: event.target.value })
                              }
                              disabled={isSaving || isCompleting}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:justify-between">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => void handleMarkCompleted()}
                      disabled={!canComplete || isSaving || isCompleting}
                    >
                      {isCompleting ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                          Completing…
                        </>
                      ) : (
                        "Mark Request as Completed"
                      )}
                    </Button>
                    <Button
                      type="button"
                      onClick={() => void handleSaveProcessing()}
                      disabled={isSaving || isCompleting}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {isSaving ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                          Saving…
                        </>
                      ) : (
                        "Save Processing Records"
                      )}
                    </Button>
                  </div>
                  {hasRowErrors ? (
                    <p className="text-right text-xs text-muted-foreground sm:text-right">
                      Fix the highlighted weight balances to save.
                    </p>
                  ) : null}
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </section>
  );
}
