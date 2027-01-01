"use client";

import { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  Check,
  CreditCard,
  Loader2,
  Recycle,
  Truck,
  User,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useSession } from "@/lib/auth-client";
import {
  cancelCustomerRequest,
  getCustomerRequestById,
  type CustomerRequestDetail,
} from "@/lib/actions/customer";
import { initiatePayment } from "@/lib/actions/payment";
import { cn } from "@/lib/utils";

const CANCELLABLE_STATUSES = ["PENDING", "REQUESTED", "APPROVED", "SCHEDULED"];

const TIMELINE_STEPS = [
  { key: "PENDING", label: "Requested" },
  { key: "APPROVED", label: "Approved" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "COMPLETED", label: "Completed" },
];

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
    default:
      return "";
  }
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function operatorDisplay(request: CustomerRequestDetail) {
  const operator = request.operator;
  if (operator && typeof operator === "object") {
    return {
      name: operator.fullName || operator.name || "—",
      email: operator.email || "",
      phone: operator.phone || "",
    };
  }
  return null;
}

export default function RequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [request, setRequest] = useState<CustomerRequestDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCancelDialog, setShowCancelDialog] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isPaying, setIsPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const loadRequest = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCustomerRequestById(id, userId);
      setRequest(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error
          ? fetchError.message
          : "Failed to load request details."
      );
    } finally {
      setIsLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    if (userId) void loadRequest();
  }, [loadRequest, userId]);

  // Payment gateway return notices (?payment=success|failed|cancelled).
  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("payment");
    if (outcome === "success") {
      setPaymentNotice("Payment successful — thank you! Your payment is being confirmed.");
    } else if (outcome === "failed") {
      setPaymentNotice("Payment failed. Please retry using Pay Now below.");
    } else if (outcome === "cancelled") {
      setPaymentNotice("Payment was cancelled. You can retry anytime.");
    }
  }, []);

  async function handlePayNow() {
    if (isPaying) return;
    setPayError(null);
    setIsPaying(true);
    try {
      const result = await initiatePayment(id);
      window.location.href = result.paymentUrl;
    } catch (payError) {
      console.error("Payment initiation failed:", payError);
      setPayError(
        payError instanceof Error
          ? payError.message
          : "Payment could not be started. Please try again."
      );
      setIsPaying(false);
    }
  }

  async function handleConfirmCancel() {
    if (!userId || isCancelling) return;
    setIsCancelling(true);
    try {
      const updated = await cancelCustomerRequest(id, userId);
      setRequest((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              collectionStatus: updated.status,
              scheduledPickupDate:
                updated.preferredDate ?? prev.scheduledPickupDate ?? null,
              pickupAddress: updated.address ?? prev.pickupAddress,
              finalCollectionFee:
                updated.finalPrice ?? prev.finalCollectionFee ?? null,
              recyclingSummary:
                prev.recyclingSummary ?? {
                  totalEstimatedWeightKg: updated.estimatedWeightKg,
                  actualCollectedWeightKg: updated.actualWeightKg ?? null,
                  items: [],
                },
            }
          : prev
      );
      toast.success("Request cancelled successfully");
      setShowCancelDialog(false);
    } catch (cancelError) {
      toast.error(
        cancelError instanceof Error
          ? cancelError.message
          : "Failed to cancel this request."
      );
    } finally {
      setIsCancelling(false);
    }
  }

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading request details">
        <div className="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <div className="mt-6 h-48 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading request details…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  if (error || !request) {
    return (
      <section>
        <Button asChild variant="ghost" size="sm" className="mb-4 gap-1.5">
          <Link href="/dashboard/requests">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Requests
          </Link>
        </Button>
        <Alert variant="destructive">
          <AlertTitle>Couldn&apos;t load this request</AlertTitle>
          <AlertDescription>
            {error || "Request not found."}{" "}
            <button
              type="button"
              onClick={() => void loadRequest()}
              className="font-semibold underline underline-offset-4"
            >
              Retry
            </button>
          </AlertDescription>
        </Alert>
      </section>
    );
  }

  const isCancellable = CANCELLABLE_STATUSES.includes(request.status);
  const timelineIndex = TIMELINE_STEPS.findIndex((s) => s.key === request.status);
  const isTerminal = request.status === "REJECTED" || request.status === "CANCELLED";
  const operatorInfo = operatorDisplay(request);
  const wasteItems =
    request.items && request.items.length > 0
      ? request.items
      : [
          {
            categoryName:
              request.category && typeof request.category === "object"
                ? request.category.name
                : "Waste collection",
            estimatedWeightKg: request.estimatedWeightKg,
            unitPriceSnapshot: 0,
            estimatedPrice: request.estimatedPrice,
            description: "",
            imageUrl: "",
          },
        ];

  return (
    <section className="min-w-0">
      <Button asChild variant="ghost" size="sm" className="mb-4 gap-1.5">
        <Link href="/dashboard/requests">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to My Requests
        </Link>
      </Button>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
              {request.requestNumber}
            </h1>
            <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
              {formatLabel(request.status)}
            </Badge>
            <Badge
              variant="secondary"
              className={cn("capitalize", paymentBadgeClass(request.paymentStatus))}
            >
              {formatLabel(request.paymentStatus)}
            </Badge>
          </div>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Requested on {formatDate(request.createdAt)}
          </p>
        </div>

        {isCancellable ? (
          <Button
            type="button"
            variant="outline"
            className="shrink-0 gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
            onClick={() => setShowCancelDialog(true)}
          >
            <Ban className="h-4 w-4" aria-hidden="true" />
            Cancel Request
          </Button>
        ) : null}
      </div>

      {paymentNotice ? (
        <Alert
          className={cn(
            "mt-6",
            paymentNotice.startsWith("Payment successful") &&
              "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          )}
          variant={paymentNotice.startsWith("Payment successful") ? "default" : "destructive"}
        >
          <AlertTitle>{paymentNotice.startsWith("Payment failed") ? "Payment failed" : "Payment update"}</AlertTitle>
          <AlertDescription>{paymentNotice}</AlertDescription>
        </Alert>
      ) : null}

      {request.status === "REJECTED" && request.rejectionReason ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Request rejected</AlertTitle>
          <AlertDescription>{request.rejectionReason}</AlertDescription>
        </Alert>
      ) : null}
      {request.status === "CANCELLED" ? (
        <Alert className="mt-6">
          <AlertTitle>Request cancelled</AlertTitle>
          <AlertDescription>
            This collection request was cancelled and no pickup is scheduled.
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Status timeline */}
      {!isTerminal && timelineIndex >= 0 ? (
        <Card className="mt-6 shadow-sm">
          <CardHeader>
            <CardTitle>Collection Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <ol className="flex items-start" aria-label="Request progress">
              {TIMELINE_STEPS.map((step, index) => {
                const isCompleted = index < timelineIndex;
                const isCurrent = index === timelineIndex;
                return (
                  <li key={step.key} className="flex min-w-0 flex-1 items-start last:flex-none">
                    <div className="flex flex-col items-center gap-1.5">
                      <span
                        className={cn(
                          "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                          isCompleted && "border-emerald-600 bg-emerald-600 text-white",
                          isCurrent &&
                            "border-emerald-600 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
                          !isCompleted &&
                            !isCurrent &&
                            "border-muted-foreground/30 text-muted-foreground"
                        )}
                        aria-current={isCurrent ? "step" : undefined}
                      >
                        {isCompleted ? (
                          <Check className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <span className="text-xs font-bold">{index + 1}</span>
                        )}
                      </span>
                      <span
                        className={cn(
                          "text-center text-xs font-medium",
                          isCurrent ? "text-foreground" : "text-muted-foreground"
                        )}
                      >
                        {step.label}
                      </span>
                    </div>
                    {index < TIMELINE_STEPS.length - 1 ? (
                      <span
                        aria-hidden="true"
                        className={cn(
                          "mx-2 mt-4 h-0.5 flex-1 rounded-full",
                          index < timelineIndex ? "bg-emerald-600" : "bg-border"
                        )}
                      />
                    ) : null}
                  </li>
                );
              })}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Waste items */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Waste Items</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {wasteItems.map((item, index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 rounded-xl border p-3.5"
                >
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="h-12 w-12 shrink-0 rounded-lg border object-cover"
                    />
                  ) : (
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                      <Recycle className="h-6 w-6" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{item.categoryName}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {item.estimatedWeightKg} kg
                      {item.unitPriceSnapshot > 0
                        ? ` × ৳${item.unitPriceSnapshot.toFixed(2)}`
                        : ""}
                      {item.description ? ` · ${item.description}` : ""}
                    </p>
                  </div>
                  <p className="shrink-0 font-semibold">
                    ৳{Number(item.estimatedPrice).toFixed(2)}
                  </p>
                </div>
              ))}
              <div className="flex items-center justify-between border-t pt-3 text-sm">
                <span className="text-muted-foreground">
                  Total estimated weight: {Number(request.estimatedWeightKg).toFixed(1)} kg
                </span>
                <span className="font-bold">
                  Estimated fee: ৳{Number(request.estimatedPrice).toFixed(2)}
                </span>
              </div>
            </CardContent>
          </Card>

          {/* Recycling summary */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Recycling Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-muted/50 p-3.5">
                  <dt className="text-muted-foreground">Estimated waste</dt>
                  <dd className="mt-0.5 text-lg font-bold">
                    {Number(request.recyclingSummary?.totalEstimatedWeightKg ?? request.estimatedWeightKg).toFixed(1)} kg
                  </dd>
                </div>
                <div className="rounded-xl bg-muted/50 p-3.5">
                  <dt className="text-muted-foreground">Actual collected weight</dt>
                  <dd className="mt-0.5 text-lg font-bold">
                    {request.actualWeightKg != null
                      ? `${Number(request.actualWeightKg).toFixed(1)} kg`
                      : "—"}
                  </dd>
                </div>
              </dl>
              {request.collectionNotes ? (
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">Collection notes: </span>
                  {request.collectionNotes}
                </p>
              ) : (
                <p className="mt-4 text-sm text-muted-foreground">
                  Collected waste is sorted by category at the recycling center.
                  The actual collected weight will appear here after pickup.
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          {/* Pickup details */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Pickup Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <div>
                  <dt className="text-muted-foreground">Pickup Address</dt>
                  <dd className="mt-0.5 font-medium">
                    {request.pickupAddress || request.address}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Service Area</dt>
                  <dd className="mt-0.5 font-medium">
                    {request.area && typeof request.area === "object"
                      ? `${request.area.name} · ${request.area.city}`
                      : "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Scheduled Pickup Date</dt>
                  <dd className="mt-0.5 font-medium">
                    {formatDate(request.scheduledPickupDate || request.preferredDate)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Time Slot</dt>
                  <dd className="mt-0.5 font-medium">{request.preferredTimeSlot || "—"}</dd>
                </div>
                {request.instructions ? (
                  <div>
                    <dt className="text-muted-foreground">Instructions</dt>
                    <dd className="mt-0.5">{request.instructions}</dd>
                  </div>
                ) : null}
              </dl>
            </CardContent>
          </Card>

          {/* Fees */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle>Fees &amp; Payment</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Estimated Collection Fee</dt>
                  <dd className="font-semibold">
                    ৳{Number(request.estimatedPrice).toFixed(2)}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Final Collection Fee</dt>
                  <dd className="font-semibold">
                    {request.finalCollectionFee != null
                      ? `৳${Number(request.finalCollectionFee).toFixed(2)}`
                      : "—"}
                  </dd>
                </div>
                <div className="flex items-center justify-between">
                  <dt className="text-muted-foreground">Payment Status</dt>
                  <dd>
                    <Badge
                      variant="secondary"
                      className={cn("capitalize", paymentBadgeClass(request.paymentStatus))}
                    >
                      {formatLabel(request.paymentStatus)}
                    </Badge>
                  </dd>
                </div>
              </dl>

              {request.paymentStatus === "PAID" ? (
                <p className="mt-4 flex items-center gap-1.5 border-t pt-4 text-sm font-medium text-emerald-700 dark:text-emerald-300">
                  <Check className="h-4 w-4" aria-hidden="true" />
                  Paid in full — thank you!
                </p>
              ) : request.status !== "REJECTED" && request.status !== "CANCELLED" ? (
                <div className="mt-4 border-t pt-4">
                  <Button
                    type="button"
                    onClick={() => void handlePayNow()}
                    disabled={isPaying}
                    className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {isPaying ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        Redirecting to payment…
                      </>
                    ) : (
                      <>
                        <CreditCard className="mr-2 h-4 w-4" aria-hidden="true" />
                        {request.paymentStatus === "FAILED" || request.paymentStatus === "PENDING"
                          ? "Retry Payment"
                          : "Pay Now"}{" "}
                        · ৳
                        {Number(
                          request.finalCollectionFee ?? request.finalPrice ?? request.estimatedPrice
                        ).toFixed(2)}
                      </>
                    )}
                  </Button>
                  {payError ? (
                    <p className="mt-2 text-sm text-destructive">{payError}</p>
                  ) : null}
                </div>
              ) : null}
            </CardContent>
          </Card>

          {/* Operator */}
          <Card className="shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Truck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                Assigned Operator
              </CardTitle>
            </CardHeader>
            <CardContent>
              {operatorInfo ? (
                <div className="space-y-2 text-sm">
                  <p className="flex items-center gap-2 font-semibold">
                    <User className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                    {operatorInfo.name}
                  </p>
                  {operatorInfo.email ? (
                    <p className="truncate pl-6 text-muted-foreground">{operatorInfo.email}</p>
                  ) : null}
                  {operatorInfo.phone ? (
                    <p className="pl-6 text-muted-foreground">{operatorInfo.phone}</p>
                  ) : null}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Not assigned yet — an operator will be assigned when your
                  request is approved.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Cancel confirmation */}
      <AlertDialog open={showCancelDialog} onOpenChange={(open) => { if (!open && !isCancelling) setShowCancelDialog(false); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this request?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel pickup request{" "}
              <span className="font-semibold text-foreground">{request.requestNumber}</span>?
              This cannot be undone, and no pickup will be scheduled.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isCancelling}>Keep Request</AlertDialogCancel>
            <AlertDialogAction
              disabled={isCancelling}
              onClick={(event) => {
                event.preventDefault();
                void handleConfirmCancel();
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isCancelling ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                  Cancelling…
                </>
              ) : (
                "Yes, Cancel Request"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
