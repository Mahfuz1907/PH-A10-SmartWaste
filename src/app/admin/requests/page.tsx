"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Ban,
  ClipboardList,
  Eye,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
} from "lucide-react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Textarea } from "@/components/ui/textarea";
import { getOperators, type Operator } from "@/lib/actions/operator";
import {
  approveAndAssign,
  deleteRequest,
  getRequestById,
  getRequests,
  PAYMENT_STATUSES,
  reassignOperator,
  rejectRequest,
  REQUEST_STATUSES,
  type CollectionRequest,
} from "@/lib/actions/request";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | string;
type PaymentFilter = "all" | string;

type AssignDialogState = {
  mode: "approve" | "reassign";
  request: CollectionRequest;
} | null;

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

function paymentBadgeClass(status: string): string {
  switch (status) {
    case "PAID":
      return "border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90";
    case "FAILED":
      return "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";
    case "PENDING":
      return "border-transparent bg-amber-500 text-white hover:bg-amber-500/90";
    case "REFUNDED":
      return "border-sky-600/50 text-sky-700 dark:text-sky-300";
    default:
      return "";
  }
}

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function customerDisplayName(request: CollectionRequest): string {
  const customer = request.customer;
  if (customer && typeof customer === "object") {
    return customer.fullName || customer.name || request.customerName || "—";
  }
  return request.customerName || "—";
}

function customerEmail(request: CollectionRequest): string | null {
  const customer = request.customer;
  return customer && typeof customer === "object" ? (customer.email ?? null) : null;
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
    return operator.fullName || operator.name || "—";
  }
  return "Unassigned";
}

function operatorIdOf(request: CollectionRequest): string | null {
  const operator = request.operator;
  if (!operator) return null;
  return typeof operator === "string" ? operator : operator._id;
}

export default function AdminRequestsPage() {
  const [requests, setRequests] = useState<CollectionRequest[]>([]);
  const [operators, setOperators] = useState<Operator[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [paymentFilter, setPaymentFilter] = useState<PaymentFilter>("all");

  const [viewingRequest, setViewingRequest] = useState<CollectionRequest | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);

  const [assignDialog, setAssignDialog] = useState<AssignDialogState>(null);
  const [selectedOperatorId, setSelectedOperatorId] = useState("");
  const [assignError, setAssignError] = useState<string | null>(null);
  const [isAssigning, setIsAssigning] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<CollectionRequest | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [isRejecting, setIsRejecting] = useState(false);

  const [deletingRequest, setDeletingRequest] = useState<CollectionRequest | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadRequests = useCallback(
    async (filters: { search: string; status: string; paymentStatus: string }) => {
      setIsLoadingList(true);
      setListError(null);
      try {
        const data = await getRequests({
          search: filters.search || undefined,
          status: filters.status === "all" ? undefined : filters.status,
          paymentStatus:
            filters.paymentStatus === "all" ? undefined : filters.paymentStatus,
        });
        setRequests(data);
      } catch (error) {
        setListError(
          error instanceof Error ? error.message : "Failed to load collection requests."
        );
      } finally {
        setIsLoadingList(false);
      }
    },
    []
  );

  const reloadWithCurrentFilters = useCallback(() => {
    void loadRequests({
      search: search.trim(),
      status: statusFilter,
      paymentStatus: paymentFilter,
    });
  }, [loadRequests, search, statusFilter, paymentFilter]);

  // Debounced server-side filtering (search by request # / customer name).
  useEffect(() => {
    const timeout = setTimeout(() => {
      void loadRequests({
        search: search.trim(),
        status: statusFilter,
        paymentStatus: paymentFilter,
      });
    }, 350);
    return () => clearTimeout(timeout);
  }, [loadRequests, search, statusFilter, paymentFilter]);

  // Active operators for the Approve & Assign / Reassign dropdowns.
  useEffect(() => {
    getOperators({ activeOnly: true })
      .then(setOperators)
      .catch(() => setOperators([]));
  }, []);

  async function handleViewRequest(request: CollectionRequest) {
    setIsLoadingDetails(true);
    setViewingRequest(null);
    try {
      const details = await getRequestById(request._id);
      setViewingRequest(details);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load request details."
      );
    } finally {
      setIsLoadingDetails(false);
    }
  }

  function openAssignDialog(mode: "approve" | "reassign", request: CollectionRequest) {
    setAssignDialog({ mode, request });
    setAssignError(null);
    setSelectedOperatorId(operatorIdOf(request) ?? operators[0]?._id ?? "");
  }

  async function handleAssignSubmit() {
    if (!assignDialog) return;

    if (!selectedOperatorId) {
      setAssignError("Please select an operator.");
      return;
    }

    setAssignError(null);
    setIsAssigning(true);
    try {
      if (assignDialog.mode === "approve") {
        await approveAndAssign(assignDialog.request._id, selectedOperatorId);
        toast.success("Request approved and operator assigned");
      } else {
        await reassignOperator(assignDialog.request._id, selectedOperatorId);
        toast.success("Operator reassigned successfully");
      }
      setAssignDialog(null);
      reloadWithCurrentFilters();
    } catch (error) {
      setAssignError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsAssigning(false);
    }
  }

  async function handleRejectSubmit() {
    if (!rejectTarget) return;

    if (!rejectionReason.trim()) {
      setRejectError("Rejection reason is required.");
      return;
    }

    setRejectError(null);
    setIsRejecting(true);
    try {
      await rejectRequest(rejectTarget._id, rejectionReason.trim());
      toast.success("Request rejected");
      setRejectTarget(null);
      setRejectionReason("");
      reloadWithCurrentFilters();
    } catch (error) {
      setRejectError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsRejecting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingRequest || isDeleting) return;

    setIsDeleting(true);
    try {
      const result = await deleteRequest(deletingRequest._id);
      toast.success(result.message || "Collection request deleted successfully.");
      setDeletingRequest(null);
      reloadWithCurrentFilters();
    } catch (error) {
      // Blocked deletes (collection/payment records, PAID) surface here.
      toast.error(
        error instanceof Error ? error.message : "Failed to delete the request."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const isFiltered =
    search.trim() !== "" || statusFilter !== "all" || paymentFilter !== "all";

  function clearFilters() {
    setSearch("");
    setStatusFilter("all");
    setPaymentFilter("all");
  }

  return (
    <section className="min-w-0">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold">Collection Requests</h1>
        <p className="mt-2 text-muted-foreground">
          Review pickup requests, assign operators, and track payment status.
        </p>
      </div>

      {/* List area: loading / error / empty / filters + table */}
      {isLoadingList && requests.length === 0 ? (
        <div role="status" aria-label="Loading collection requests" className="mt-8 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
          <span className="sr-only">Loading collection requests…</span>
        </div>
      ) : listError ? (
        <Alert variant="destructive" className="mt-8">
          <AlertTitle>Failed to load collection requests</AlertTitle>
          <AlertDescription>
            {listError}
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={reloadWithCurrentFilters}
              >
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : (
        <div className="mt-8">
          {/* Search + status / payment filters */}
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
                placeholder="Search by request number or customer name…"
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
            <Select value={paymentFilter} onValueChange={setPaymentFilter}>
              <SelectTrigger
                className="w-full lg:w-[200px]"
                aria-label="Filter by payment status"
              >
                <SelectValue placeholder="All payments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All payments</SelectItem>
                {PAYMENT_STATUSES.map((status) => (
                  <SelectItem key={status} value={status}>
                    {formatLabel(status)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-base font-semibold">All collection requests</h2>
            <Badge variant="secondary">{requests.length}</Badge>
            {isLoadingList ? (
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
            ) : null}
          </div>

          {requests.length === 0 ? (
            isFiltered ? (
              <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
                <h3 className="font-semibold">No requests match your filters</h3>
                <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                  Try a different search term or status/payment filter.
                </p>
                <Button type="button" variant="outline" className="mt-5" onClick={clearFilters}>
                  Clear filters
                </Button>
              </div>
            ) : (
              <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                  <ClipboardList className="h-7 w-7" aria-hidden="true" />
                </span>
                <h2 className="mt-5 text-lg font-semibold">No collection requests yet</h2>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Pickup requests from customers will appear here for approval
                  and operator assignment.
                </p>
              </div>
            )
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table className="min-w-[920px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Request #</TableHead>
                    <TableHead>Customer</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Operator</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Payment</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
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
                        <span className="block font-medium">
                          {customerDisplayName(request)}
                        </span>
                        {customerEmail(request) ? (
                          <span className="block max-w-[200px] truncate text-xs text-muted-foreground">
                            {customerEmail(request)}
                          </span>
                        ) : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{areaDisplay(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">{categoryDisplay(request)}</TableCell>
                      <TableCell className="whitespace-nowrap">
                        {operatorDisplay(request) === "Unassigned" ? (
                          <span className="text-muted-foreground">Unassigned</span>
                        ) : (
                          operatorDisplay(request)
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
                          {formatLabel(request.status)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="secondary"
                          className={cn("capitalize", paymentBadgeClass(request.paymentStatus))}
                        >
                          {formatLabel(request.paymentStatus)}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`View ${request.requestNumber}`}
                            onClick={() => void handleViewRequest(request)}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          {request.status === "PENDING" ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-emerald-700 hover:text-emerald-700 dark:text-emerald-300"
                              aria-label={`Approve and assign ${request.requestNumber}`}
                              onClick={() => openAssignDialog("approve", request)}
                            >
                              <UserCheck className="h-4 w-4" aria-hidden="true" />
                            </Button>
                          ) : null}
                          {request.status === "PENDING" || request.status === "APPROVED" ? (
                            <>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                aria-label={`Reassign operator for ${request.requestNumber}`}
                                onClick={() => openAssignDialog("reassign", request)}
                              >
                                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8 text-destructive hover:text-destructive"
                                aria-label={`Reject ${request.requestNumber}`}
                                onClick={() => {
                                  setRejectTarget(request);
                                  setRejectionReason("");
                                  setRejectError(null);
                                }}
                              >
                                <Ban className="h-4 w-4" aria-hidden="true" />
                              </Button>
                            </>
                          ) : null}
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            aria-label={`Delete ${request.requestNumber}`}
                            onClick={() => setDeletingRequest(request)}
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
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

      {/* Approve & Assign / Reassign dialog */}
      <Dialog
        open={Boolean(assignDialog)}
        onOpenChange={(open) => {
          if (!open && !isAssigning) setAssignDialog(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {assignDialog?.mode === "approve" ? "Approve & Assign" : "Reassign Operator"}
            </DialogTitle>
            <DialogDescription>
              {assignDialog?.mode === "approve"
                ? `Approve ${assignDialog?.request.requestNumber} and assign an active operator to collect it.`
                : `Choose a new operator for ${assignDialog?.request.requestNumber}. The customer and new operator will be notified.`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {assignError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t update assignment</AlertTitle>
                <AlertDescription>{assignError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="operatorSelect">Operator</Label>
              {operators.length === 0 ? (
                <Alert variant="destructive">
                  <AlertDescription>
                    No active operators available. Activate or create an operator
                    first, then try again.
                  </AlertDescription>
                </Alert>
              ) : (
                <Select
                  value={selectedOperatorId}
                  onValueChange={setSelectedOperatorId}
                  disabled={isAssigning}
                >
                  <SelectTrigger id="operatorSelect" aria-label="Select operator">
                    <SelectValue placeholder="Select an operator" />
                  </SelectTrigger>
                  <SelectContent>
                    {operators.map((operator) => (
                      <SelectItem key={operator._id} value={operator._id}>
                        {operator.fullName} — {operator.email}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setAssignDialog(null)}
                disabled={isAssigning}
              >
                Cancel
              </Button>
              <Button
                type="button"
                disabled={isAssigning || operators.length === 0}
                onClick={() => void handleAssignSubmit()}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isAssigning ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : assignDialog?.mode === "approve" ? (
                  "Approve & Assign"
                ) : (
                  "Reassign Operator"
                )}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {/* Reject dialog */}
      <Dialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open && !isRejecting) {
            setRejectTarget(null);
            setRejectionReason("");
            setRejectError(null);
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reject Request</DialogTitle>
            <DialogDescription>
              Rejecting {rejectTarget?.requestNumber} will notify the customer
              with your reason.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void handleRejectSubmit();
            }}
            noValidate
            className="space-y-4"
          >
            {rejectError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t reject request</AlertTitle>
                <AlertDescription>{rejectError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="rejectionReason">Rejection Reason</Label>
              <Textarea
                id="rejectionReason"
                name="rejectionReason"
                placeholder="Why is this request being rejected? (required)"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                disabled={isRejecting}
                aria-invalid={Boolean(rejectError)}
                aria-describedby={rejectError ? "rejectionReason-error" : undefined}
                className={rejectError ? "border-destructive focus-visible:ring-destructive" : undefined}
              />
              {rejectError ? (
                <p id="rejectionReason-error" className="text-sm text-destructive">
                  {rejectError}
                </p>
              ) : null}
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectionReason("");
                  setRejectError(null);
                }}
                disabled={isRejecting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isRejecting} variant="destructive">
                {isRejecting ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Rejecting…
                  </>
                ) : (
                  "Reject Request"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Details dialog */}
      <Dialog
        open={isLoadingDetails || Boolean(viewingRequest)}
        onOpenChange={(open) => {
          if (!open) {
            setViewingRequest(null);
            setIsLoadingDetails(false);
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Request Details</DialogTitle>
            <DialogDescription>Full details for this collection request.</DialogDescription>
          </DialogHeader>

          {isLoadingDetails ? (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              <p className="text-sm">Loading request details…</p>
            </div>
          ) : viewingRequest ? (
            <div className="space-y-5">
              {viewingRequest.status === "REJECTED" && viewingRequest.rejectionReason ? (
                <Alert variant="destructive">
                  <AlertTitle>Rejected</AlertTitle>
                  <AlertDescription>{viewingRequest.rejectionReason}</AlertDescription>
                </Alert>
              ) : null}

              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-lg font-bold">
                  {viewingRequest.requestNumber}
                </span>
                <Badge className={cn("capitalize", statusBadgeClass(viewingRequest.status))}>
                  {formatLabel(viewingRequest.status)}
                </Badge>
                <Badge
                  variant="secondary"
                  className={cn("capitalize", paymentBadgeClass(viewingRequest.paymentStatus))}
                >
                  {formatLabel(viewingRequest.paymentStatus)}
                </Badge>
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-muted-foreground">Customer</dt>
                  <dd className="mt-0.5 font-semibold">{customerDisplayName(viewingRequest)}</dd>
                  {customerEmail(viewingRequest) ? (
                    <dd className="text-muted-foreground">{customerEmail(viewingRequest)}</dd>
                  ) : null}
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Customer Phone</dt>
                  <dd className="mt-0.5">{viewingRequest.customerPhone || "—"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Pickup Address</dt>
                  <dd className="mt-0.5">{viewingRequest.address}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Area</dt>
                  <dd className="mt-0.5">{areaDisplay(viewingRequest)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Category</dt>
                  <dd className="mt-0.5">{categoryDisplay(viewingRequest)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Assigned Operator</dt>
                  <dd className="mt-0.5">{operatorDisplay(viewingRequest)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Estimated Weight</dt>
                  <dd className="mt-0.5">{Number(viewingRequest.estimatedWeightKg).toFixed(1)} kg</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Estimated Price</dt>
                  <dd className="mt-0.5 font-semibold">
                    ৳{Number(viewingRequest.estimatedPrice).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Created</dt>
                  <dd className="mt-0.5">{formatDate(viewingRequest.createdAt)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Last updated</dt>
                  <dd className="mt-0.5">{formatDate(viewingRequest.updatedAt)}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2">
                <Badge variant="outline">
                  Collection record: {viewingRequest.hasCollectionRecord ? "Yes" : "No"}
                </Badge>
                <Badge variant="outline">
                  Payment record: {viewingRequest.hasPaymentRecord ? "Yes" : "No"}
                </Badge>
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingRequest(null)}
                >
                  Close
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <AlertDialog
        open={Boolean(deletingRequest)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingRequest(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete request?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deletingRequest?.requestNumber}
              </span>
              ? Requests with collection/payment records or a PAID status cannot
              be deleted. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={isDeleting}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmDelete();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isDeleting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Deleting…
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
