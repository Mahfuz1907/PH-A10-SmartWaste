"use client";

import { use, useCallback, useEffect, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Ban,
  CalendarCheck,
  CircleCheck,
  ClipboardList,
  ImagePlus,
  Loader2,
  Truck,
  X,
} from "lucide-react";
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
  collectOperatorRequest,
  finalizeOperatorFee,
  getOperatorRequestById,
  scheduleOperatorRequest,
  type OperatorRequestDetail,
} from "@/lib/actions/operator-dashboard";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

const TIME_SLOTS = [
  "Morning (8 AM – 12 PM)",
  "Afternoon (12 PM – 4 PM)",
  "Evening (4 PM – 8 PM)",
];

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

type DetailItem = {
  category?: string | { _id: string; name?: string; pricePerKg?: number };
  categoryName?: string;
  estimatedWeightKg?: number;
  actualWeightKg?: number | null;
  unitPriceSnapshot?: number;
  estimatedPrice?: number;
  description?: string;
  imageUrl?: string;
};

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
    case "AWAITING_PAYMENT":
      return "border-transparent bg-violet-600 text-white hover:bg-violet-600/90";
    case "COLLECTED":
      return "border-transparent bg-amber-500 text-white hover:bg-amber-500/90";
    case "SCHEDULED":
      return "border-transparent bg-teal-600 text-white hover:bg-teal-600/90";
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

function toDateInputValue(value?: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function categoryIdOf(item: DetailItem): string {
  if (!item.category) return "";
  return typeof item.category === "string" ? item.category : item.category._id;
}

function categoryNameOf(item: DetailItem): string {
  if (item.categoryName) return item.categoryName;
  if (item.category && typeof item.category === "object") {
    return item.category.name ?? "Waste category";
  }
  return "Waste category";
}

function operatorDisplay(request: OperatorRequestDetail) {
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

function unitPriceOf(item: DetailItem): number {
  if (item.unitPriceSnapshot) return Number(item.unitPriceSnapshot);
  if (item.category && typeof item.category === "object") {
    return Number(item.category.pricePerKg) || 0;
  }
  return 0;
}

export default function OperatorRequestDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [request, setRequest] = useState<OperatorRequestDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Step 2: schedule form
  const [scheduledDate, setScheduledDate] = useState("");
  const [scheduledTimeSlot, setScheduledTimeSlot] = useState("");
  const [isScheduling, setIsScheduling] = useState(false);

  // Step 3: collection form
  const [actualWeights, setActualWeights] = useState<Record<string, string>>({});
  const [collectionDate, setCollectionDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [collectionNotes, setCollectionNotes] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [proofPreview, setProofPreview] = useState<string | null>(null);
  const [isCollecting, setIsCollecting] = useState(false);

  // Step 4: finalize fee
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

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
      const data = await getOperatorRequestById(id, userId);
      setRequest(data);
      setScheduledDate(
        toDateInputValue(data.scheduledDate) ||
          toDateInputValue(data.preferredDate) ||
          ""
      );
      setScheduledTimeSlot(data.scheduledTimeSlot || data.preferredTimeSlot || "");
      setCollectionNotes(data.collectionNotes || "");
      const weights: Record<string, string> = {};
      for (const item of (data.items ?? []) as DetailItem[]) {
        const categoryId = categoryIdOf(item);
        if (categoryId) {
          weights[categoryId] = String(
            item.actualWeightKg ?? item.estimatedWeightKg ?? ""
          );
        }
      }
      setActualWeights(weights);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "Failed to load request details."
      );
    } finally {
      setIsLoading(false);
    }
  }, [id, userId]);

  useEffect(() => {
    if (userId) void loadRequest();
  }, [loadRequest, userId]);

  const items = (request?.items ?? []) as DetailItem[];
  const fallbackItem: DetailItem[] =
    items.length > 0
      ? items
      : request
        ? [
            {
              category: request.category,
              categoryName:
                request.category && typeof request.category === "object"
                  ? request.category.name
                  : "Waste collection",
              estimatedWeightKg: request.estimatedWeightKg,
              actualWeightKg: request.actualWeightKg,
              unitPriceSnapshot: 0,
              estimatedPrice: request.estimatedPrice,
              imageUrl: "",
            },
          ]
        : [];
  const effectiveItems = request ? (items.length > 0 ? items : fallbackItem) : [];
  const operatorInfo = request ? operatorDisplay(request) : null;

  const computedFinalFee = effectiveItems.reduce((sum, item) => {
    const actual = Number(actualWeights[categoryIdOf(item)]) || 0;
    return sum + actual * unitPriceOf(item);
  }, 0);
  const hasRecordedActuals = effectiveItems.every((item) => {
    const raw = actualWeights[categoryIdOf(item)];
    return raw !== undefined && raw !== "" && Number.isFinite(Number(raw));
  });

  function handleProofChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setActionError("Please select an image file for the proof photo.");
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setActionError("Proof image must be 5 MB or smaller.");
      event.target.value = "";
      return;
    }
    if (proofPreview?.startsWith("blob:")) URL.revokeObjectURL(proofPreview);
    setProofFile(file);
    setProofPreview(URL.createObjectURL(file));
    setActionError(null);
  }

  function removeProof() {
    if (proofPreview?.startsWith("blob:")) URL.revokeObjectURL(proofPreview);
    setProofFile(null);
    setProofPreview(null);
  }

  async function handleScheduleSubmit() {
    if (!userId || !request || isScheduling) return;
    if (!scheduledDate) {
      setActionError("Please choose a scheduled pickup date.");
      return;
    }
    if (!scheduledTimeSlot) {
      setActionError("Please choose a scheduled time slot.");
      return;
    }
    setActionError(null);
    setIsScheduling(true);
    try {
      await scheduleOperatorRequest(id, userId, {
        scheduledDate: new Date(`${scheduledDate}T00:00:00`).toISOString(),
        scheduledTimeSlot,
      });
      toast.success("Pickup scheduled successfully");
      await loadRequest();
    } catch (scheduleError) {
      setActionError(
        scheduleError instanceof Error
          ? scheduleError.message
          : "Something went wrong while scheduling. Please try again."
      );
    } finally {
      setIsScheduling(false);
    }
  }

  async function handleCollectSubmit() {
    if (!userId || !request || isCollecting) return;

    const invalidItem = effectiveItems.find((item) => {
      const raw = actualWeights[categoryIdOf(item)];
      const value = Number(raw);
      return raw === undefined || raw === "" || !Number.isFinite(value) || value < 0;
    });
    if (invalidItem) {
      setActionError(
        `Enter a valid actual weight for ${categoryNameOf(invalidItem)}.`
      );
      return;
    }

    setActionError(null);
    setIsCollecting(true);
    try {
      let proofImageUrl: string | undefined;
      if (proofFile) {
        const uploaded = await uploadToCloudinary(proofFile);
        proofImageUrl = uploaded.url;
      }

      await collectOperatorRequest(id, userId, {
        items: effectiveItems.map((item) => ({
          categoryId: categoryIdOf(item),
          actualWeightKg: Number(actualWeights[categoryIdOf(item)]),
        })),
        collectionDate: collectionDate
          ? new Date(`${collectionDate}T00:00:00`).toISOString()
          : undefined,
        ...(collectionNotes.trim() ? { notes: collectionNotes.trim() } : {}),
        ...(proofImageUrl ? { proofImageUrl } : {}),
      });
      toast.success("Collection recorded successfully");
      removeProof();
      await loadRequest();
    } catch (collectError) {
      setActionError(
        collectError instanceof Error
          ? collectError.message
          : "Something went wrong while recording the collection. Please try again."
      );
    } finally {
      setIsCollecting(false);
    }
  }

  async function handleFinalizeFee() {
    if (!userId || !request || isFinalizing) return;
    setActionError(null);
    setIsFinalizing(true);
    try {
      const updated = await finalizeOperatorFee(id, userId);
      toast.success("Final fee calculated successfully");
      setRequest((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              collectionStatus: updated.status,
              finalFee: updated.finalPrice ?? prev.finalFee ?? null,
            }
          : prev
      );
      await loadRequest();
    } catch (finalizeError) {
      setActionError(
        finalizeError instanceof Error
          ? finalizeError.message
          : "Something went wrong while finalizing the fee. Please try again."
      );
    } finally {
      setIsFinalizing(false);
    }
  }

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading request details">
        <div className="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 h-64 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading request details…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  const timeSlotOptions = Array.from(
    new Set(
      [
        scheduledTimeSlot,
        request?.preferredTimeSlot,
        ...TIME_SLOTS,
      ].filter(Boolean) as string[]
    )
  );

  return (
    <section className="min-w-0">
      <Button asChild variant="ghost" size="sm" className="mb-4 gap-1.5">
        <Link href="/operator/requests">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to Assigned Requests
        </Link>
      </Button>

      {error || !request ? (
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
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-2xl font-bold tracking-tight sm:text-3xl">
                  {request.requestNumber}
                </h1>
                <Badge className={cn("capitalize", statusBadgeClass(request.status))}>
                  {formatLabel(request.status)}
                </Badge>
                <Badge variant="secondary" className="capitalize">
                  {formatLabel(request.paymentStatus)} payment
                </Badge>
              </div>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Requested on {formatDate(request.createdAt)}
              </p>
            </div>
          </div>

          {request.status === "REJECTED" && request.rejectionReason ? (
            <Alert variant="destructive" className="mt-6">
              <AlertTitle>Request rejected</AlertTitle>
              <AlertDescription>{request.rejectionReason}</AlertDescription>
            </Alert>
          ) : null}
          {request.status === "CANCELLED" ? (
            <Alert className="mt-6">
              <AlertTitle>Request cancelled</AlertTitle>
              <AlertDescription>This collection request was cancelled.</AlertDescription>
            </Alert>
          ) : null}

          {/* Step 1: Request information */}
          <div className="mt-6 grid items-start gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Step 1 · Request Information</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Customer</dt>
                      <dd className="mt-0.5 font-semibold">
                        {request.customerName ||
                          (request.customer && typeof request.customer === "object"
                            ? request.customer.fullName || request.customer.name
                            : "—")}
                      </dd>
                      {request.customer && typeof request.customer === "object" && request.customer.email ? (
                        <dd className="text-muted-foreground">{request.customer.email}</dd>
                      ) : null}
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Customer Phone</dt>
                      <dd className="mt-0.5 font-medium">
                        {request.customerPhone ||
                          (request.customer && typeof request.customer === "object"
                            ? request.customer.phone
                            : null) ||
                          "—"}
                      </dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">Pickup Address</dt>
                      <dd className="mt-0.5 font-medium">{request.address}</dd>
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
                      <dt className="text-muted-foreground">Preferred Pickup</dt>
                      <dd className="mt-0.5 font-medium">
                        {formatDate(request.preferredDate)}
                        {request.preferredTimeSlot ? ` · ${request.preferredTimeSlot}` : ""}
                      </dd>
                    </div>
                    {request.instructions ? (
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground">Customer Instructions</dt>
                        <dd className="mt-0.5">{request.instructions}</dd>
                      </div>
                    ) : null}
                  </dl>

                  <div className="mt-5 space-y-2">
                    {effectiveItems.map((item, index) => (
                      <div
                        key={index}
                        className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{categoryNameOf(item)}</p>
                          <p className="text-sm text-muted-foreground">
                            Estimated {Number(item.estimatedWeightKg ?? 0).toFixed(1)} kg
                            {item.description ? ` · ${item.description}` : ""}
                          </p>
                        </div>
                        <p className="shrink-0 text-sm font-semibold">
                          ৳{Number(item.estimatedPrice ?? 0).toFixed(2)}
                        </p>
                      </div>
                    ))}
                    <div className="flex items-center justify-between px-1 pt-1 text-sm">
                      <span className="text-muted-foreground">Estimated fee</span>
                      <span className="font-bold">
                        ৳{Number(request.estimatedPrice).toFixed(2)}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {actionError ? (
                <Alert variant="destructive">
                  <AlertTitle>Action failed</AlertTitle>
                  <AlertDescription>{actionError}</AlertDescription>
                </Alert>
              ) : null}

              {/* Step 2: Schedule confirmation */}
              {request.status === "PENDING" ? (
                <Alert>
                  <AlertTitle>Waiting for admin approval</AlertTitle>
                  <AlertDescription>
                    This request is still pending admin approval. Scheduling
                    will be available once it is approved and assigned.
                  </AlertDescription>
                </Alert>
              ) : null}

              {["APPROVED", "SCHEDULED"].includes(request.status) ? (
                <Card className="shadow-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CalendarCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                      Step 2 · Confirm Pickup Schedule
                    </CardTitle>
                    <CardDescription>
                      {request.status === "SCHEDULED"
                        ? `Currently scheduled for ${formatDate(request.scheduledDate)} · ${request.scheduledTimeSlot || "—"}. You can reschedule below.`
                        : "Confirm when you will collect this waste."}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="scheduledDate">Scheduled Date</Label>
                        <Input
                          id="scheduledDate"
                          name="scheduledDate"
                          type="date"
                          value={scheduledDate}
                          onChange={(event) => setScheduledDate(event.target.value)}
                          disabled={isScheduling}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="scheduledTimeSlot">Time Slot</Label>
                        <Select
                          value={scheduledTimeSlot || undefined}
                          onValueChange={setScheduledTimeSlot}
                          disabled={isScheduling}
                        >
                          <SelectTrigger id="scheduledTimeSlot" aria-label="Scheduled time slot">
                            <SelectValue placeholder="Select a time slot" />
                          </SelectTrigger>
                          <SelectContent>
                            {timeSlotOptions.map((slot) => (
                              <SelectItem key={slot} value={slot}>
                                {slot}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={() => void handleScheduleSubmit()}
                        disabled={isScheduling}
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {isScheduling ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                            Scheduling…
                          </>
                        ) : (
                          <>
                            <CalendarCheck className="mr-2 h-4 w-4" aria-hidden="true" />
                            {request.status === "SCHEDULED" ? "Reschedule Pickup" : "Confirm Schedule"}
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {/* Step 3: Record collection */}
              {request.status === "SCHEDULED" || request.status === "IN_PROGRESS" ? (
                <Card className="shadow-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Truck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                      Step 3 · Record Collection
                    </CardTitle>
                    <CardDescription>
                      Enter the actual collected weight for each category.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {effectiveItems.map((item) => {
                      const categoryId = categoryIdOf(item);
                      return (
                        <div key={categoryId} className="grid gap-3 rounded-xl border p-3.5 sm:grid-cols-2">
                          <div>
                            <p className="font-medium">{categoryNameOf(item)}</p>
                            <p className="mt-0.5 text-sm text-muted-foreground">
                              Estimated {Number(item.estimatedWeightKg ?? 0).toFixed(1)} kg
                            </p>
                          </div>
                          <div className="space-y-2">
                            <Label htmlFor={`actual-${categoryId}`}>Actual Weight (kg)</Label>
                            <Input
                              id={`actual-${categoryId}`}
                              name={`actual-${categoryId}`}
                              type="number"
                              inputMode="decimal"
                              min="0"
                              step="any"
                              placeholder="0.0"
                              value={actualWeights[categoryId] ?? ""}
                              onChange={(event) =>
                                setActualWeights((prev) => ({
                                  ...prev,
                                  [categoryId]: event.target.value,
                                }))
                              }
                              disabled={isCollecting}
                            />
                          </div>
                        </div>
                      );
                    })}

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="collectionDate">Collection Date</Label>
                        <Input
                          id="collectionDate"
                          name="collectionDate"
                          type="date"
                          value={collectionDate}
                          onChange={(event) => setCollectionDate(event.target.value)}
                          disabled={isCollecting}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="proofImage">Proof Image (optional)</Label>
                        <Input
                          id="proofImage"
                          name="proofImage"
                          type="file"
                          accept="image/*"
                          onChange={handleProofChange}
                          disabled={isCollecting}
                        />
                      </div>
                    </div>

                    {proofPreview ? (
                      <div className="relative overflow-hidden rounded-xl border">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={proofPreview}
                          alt="Collection proof preview"
                          className="h-40 w-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={removeProof}
                          disabled={isCollecting}
                          aria-label="Remove proof image"
                          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 shadow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                        >
                          <X className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    ) : request.collectionProofImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={request.collectionProofImageUrl}
                        alt="Collection proof"
                        className="h-40 w-full rounded-xl border object-cover"
                      />
                    ) : null}

                    <div className="space-y-2">
                      <Label htmlFor="collectionNotes">Collection Notes (optional)</Label>
                      <Textarea
                        id="collectionNotes"
                        name="collectionNotes"
                        placeholder="Anything notable about this pickup…"
                        value={collectionNotes}
                        onChange={(event) => setCollectionNotes(event.target.value)}
                        disabled={isCollecting}
                      />
                    </div>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={() => void handleCollectSubmit()}
                        disabled={isCollecting}
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {isCollecting ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                            Recording…
                          </>
                        ) : (
                          <>
                            <Truck className="mr-2 h-4 w-4" aria-hidden="true" />
                            Record Collection
                          </>
                        )}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {/* Step 4: Finalize fee */}
              {request.status === "COLLECTED" || request.status === "IN_PROGRESS" ? (
                <Card className="shadow-sm">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <CircleCheck className="h-5 w-5 text-emerald-700 dark:text-emerald-300" aria-hidden="true" />
                      Step 4 · Finalize Collection Fee
                    </CardTitle>
                    <CardDescription>
                      Calculated on the server from actual weights × saved unit
                      prices. Manual fee overrides are not accepted.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="overflow-hidden rounded-xl border">
                      {effectiveItems.map((item) => {
                        const actual =
                          Number.parseFloat(actualWeights[categoryIdOf(item)] ?? "") ||
                          Number(item.actualWeightKg) ||
                          0;
                        return (
                          <div
                            key={categoryIdOf(item)}
                            className="flex items-center justify-between gap-3 border-b p-3.5 text-sm last:border-b-0"
                          >
                            <span className="font-medium">{categoryNameOf(item)}</span>
                            <span className="text-muted-foreground">
                              {actual} kg × ৳{unitPriceOf(item).toFixed(2)}
                            </span>
                            <span className="font-semibold">
                              ৳{(actual * unitPriceOf(item)).toFixed(2)}
                            </span>
                          </div>
                        );
                      })}
                      <div className="flex items-center justify-between bg-muted/50 px-3.5 py-3">
                        <span className="font-semibold">Final fee (backend-calculated)</span>
                        <span className="text-lg font-bold">
                          ৳{computedFinalFee.toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        onClick={() => void handleFinalizeFee()}
                        disabled={isFinalizing || !hasRecordedActuals}
                        className="bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        {isFinalizing ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                            Finalizing…
                          </>
                        ) : (
                          "Confirm Final Fee"
                        )}
                      </Button>
                    </div>
                    {!hasRecordedActuals ? (
                      <p className="text-right text-xs text-muted-foreground">
                        Record actual weights for every category first.
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ) : null}

              {request.status === "AWAITING_PAYMENT" ? (
                <Alert className="border-violet-200 bg-violet-50 text-violet-900 dark:border-violet-800 dark:bg-violet-950 dark:text-violet-200 [&>svg]:text-violet-600 dark:[&>svg]:text-violet-400">
                  <CircleCheck className="h-4 w-4" aria-hidden="true" />
                  <AlertTitle>Awaiting payment</AlertTitle>
                  <AlertDescription>
                    Final fee: ৳{Number(request.finalFee ?? request.finalPrice ?? 0).toFixed(2)}.
                    Once the customer pays, this request will appear in Recycling
                    for sorting.
                  </AlertDescription>
                </Alert>
              ) : null}
            </div>

            {/* Side column: operator + recycling summary */}
            <div className="space-y-6">
              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Assigned Operator</CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <p className="font-semibold">{operatorInfo?.name || "You"}</p>
                  {operatorInfo?.email ? (
                    <p className="text-muted-foreground">{operatorInfo.email}</p>
                  ) : null}
                  {operatorInfo?.phone ? (
                    <p className="text-muted-foreground">{operatorInfo.phone}</p>
                  ) : null}
                </CardContent>
              </Card>

              <Card className="shadow-sm">
                <CardHeader>
                  <CardTitle>Collection Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground">Estimated weight</dt>
                      <dd className="font-semibold">
                        {Number(request.estimatedWeightKg).toFixed(1)} kg
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground">Actual collected</dt>
                      <dd className="font-semibold">
                        {request.actualWeightKg != null
                          ? `${Number(request.actualWeightKg).toFixed(1)} kg`
                          : "—"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground">Scheduled</dt>
                      <dd className="font-medium">
                        {request.scheduledDate
                          ? `${formatDate(request.scheduledDate)} · ${request.scheduledTimeSlot || "—"}`
                          : "—"}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-muted-foreground">Final fee</dt>
                      <dd className="font-semibold">
                        {request.finalFee != null || request.finalPrice != null
                          ? `৳${Number(request.finalFee ?? request.finalPrice).toFixed(2)}`
                          : "—"}
                      </dd>
                    </div>
                    {request.collectionNotes ? (
                      <div>
                        <dt className="text-muted-foreground">Collection notes</dt>
                        <dd className="mt-0.5">{request.collectionNotes}</dd>
                      </div>
                    ) : null}
                  </dl>

                  {request.recyclingSummary ? (
                    <div className="mt-4 border-t pt-3 text-sm">
                      <p className="font-medium">Recycling</p>
                      <p className="mt-1 text-muted-foreground">
                        {request.recyclingSummary.processedCount}/
                        {request.recyclingSummary.totalCount} categories processed ·{" "}
                        {request.recyclingSummary.totalRecyclableWeightKg.toFixed(1)} kg
                        recyclable
                      </p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
