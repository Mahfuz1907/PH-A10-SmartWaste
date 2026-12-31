"use client";

import { useCallback, useEffect, useMemo, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleCheck,
  ImagePlus,
  Loader2,
  Recycle,
  Truck,
  X,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { getAreas, type Area } from "@/lib/actions/area";
import { getCategories, type Category } from "@/lib/actions/category";
import {
  createCustomerRequest,
  type CustomerCollectionRequest,
} from "@/lib/actions/customer";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { useSession } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

interface SelectedItem {
  categoryId: string;
  estimatedWeightKg: string;
  description: string;
  imageFile: File | null;
  imagePreview: string | null;
}

const STEP_LABELS = ["Categories", "Item Details", "Pickup Info", "Review", "Confirmation"];

const TIME_SLOTS = [
  "Morning (8 AM – 12 PM)",
  "Afternoon (12 PM – 4 PM)",
  "Evening (4 PM – 8 PM)",
];

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

function formatMoney(value: number): string {
  return `৳${value.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function formatDateInput(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

export default function RequestPickupPage() {
  const router = useRouter();
  const { data: session, isPending: isSessionPending } = useSession();
  const userId = session?.user?.id;

  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [areas, setAreas] = useState<Area[]>([]);
  const [isLoadingMeta, setIsLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [selectedItems, setSelectedItems] = useState<SelectedItem[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [stepError, setStepError] = useState<string | null>(null);

  const [address, setAddress] = useState("");
  const [areaId, setAreaId] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [preferredTimeSlot, setPreferredTimeSlot] = useState("");
  const [instructions, setInstructions] = useState("");

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedRequest, setSubmittedRequest] =
    useState<CustomerCollectionRequest | null>(null);

  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Customer area requires a logged-in (Better Auth) session.
  useEffect(() => {
    if (!isSessionPending && !session?.user) {
      router.replace("/login");
    }
  }, [isSessionPending, session, router]);

  const loadMeta = useCallback(async () => {
    setIsLoadingMeta(true);
    setMetaError(null);
    try {
      const [categoryData, areaData] = await Promise.all([
        getCategories({ activeOnly: true }),
        getAreas({ activeOnly: true }),
      ]);
      setCategories(categoryData);
      setAreas(areaData);
    } catch (error) {
      setMetaError(
        error instanceof Error
          ? error.message
          : "Failed to load categories and service areas."
      );
    } finally {
      setIsLoadingMeta(false);
    }
  }, []);

  useEffect(() => {
    void loadMeta();
  }, [loadMeta]);

  const categoryById = useCallback(
    (categoryId: string) => categories.find((c) => c._id === categoryId),
    [categories]
  );

  const selectedArea = useMemo(
    () => areas.find((area) => area._id === areaId),
    [areas, areaId]
  );

  const totals = useMemo(() => {
    let weight = 0;
    let price = 0;
    for (const item of selectedItems) {
      const itemWeight = Number(item.estimatedWeightKg) || 0;
      const unitPrice = Number(categoryById(item.categoryId)?.pricePerKg) || 0;
      weight += itemWeight;
      price += itemWeight * unitPrice;
    }
    return { weight, price };
  }, [selectedItems, categoryById]);

  function toggleCategory(category: Category) {
    setStepError(null);
    setSelectedItems((prev) => {
      const existing = prev.find((item) => item.categoryId === category._id);
      if (existing) {
        if (existing.imagePreview?.startsWith("blob:")) {
          URL.revokeObjectURL(existing.imagePreview);
        }
        return prev.filter((item) => item.categoryId !== category._id);
      }
      return [
        ...prev,
        {
          categoryId: category._id,
          estimatedWeightKg: "",
          description: "",
          imageFile: null,
          imagePreview: null,
        },
      ];
    });
  }

  function updateSelectedItem(
    categoryId: string,
    updates: Partial<SelectedItem>
  ) {
    setSelectedItems((prev) =>
      prev.map((item) =>
        item.categoryId === categoryId ? { ...item, ...updates } : item
      )
    );
  }

  function handleItemImageChange(
    categoryId: string,
    event: ChangeEvent<HTMLInputElement>
  ) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;

    const weightKey = `weight-${categoryId}`;
    if (!file.type.startsWith("image/")) {
      setFieldErrors((prev) => ({
        ...prev,
        [`image-${categoryId}`]: "Please select an image file.",
      }));
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        [`image-${categoryId}`]: "Image must be 5 MB or smaller.",
      }));
      event.target.value = "";
      return;
    }

    setSelectedItems((prev) =>
      prev.map((item) => {
        if (item.categoryId !== categoryId) return item;
        if (item.imagePreview?.startsWith("blob:")) {
          URL.revokeObjectURL(item.imagePreview);
        }
        return {
          ...item,
          imageFile: file,
          imagePreview: URL.createObjectURL(file),
        };
      })
    );
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next[`image-${categoryId}`];
      delete next[weightKey];
      return next;
    });
  }

  function removeItemImage(categoryId: string) {
    setSelectedItems((prev) =>
      prev.map((item) => {
        if (item.categoryId !== categoryId) return item;
        if (item.imagePreview?.startsWith("blob:")) {
          URL.revokeObjectURL(item.imagePreview);
        }
        return { ...item, imageFile: null, imagePreview: null };
      })
    );
  }

  function validateStep2(): boolean {
    const nextErrors: Record<string, string> = {};
    for (const item of selectedItems) {
      const weight = Number(item.estimatedWeightKg);
      if (!item.estimatedWeightKg.trim() || !Number.isFinite(weight) || weight <= 0) {
        nextErrors[`weight-${item.categoryId}`] =
          "Enter an estimated weight greater than 0 kg.";
      }
    }
    setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
    return Object.keys(nextErrors).length === 0;
  }

  function validateStep3(): boolean {
    const nextErrors: Record<string, string> = {};
    if (!address.trim()) nextErrors.address = "Pickup address is required.";
    if (!areaId) nextErrors.areaId = "Please select a service area.";
    if (!preferredDate) {
      nextErrors.preferredDate = "Preferred pickup date is required.";
    } else if (preferredDate < today) {
      nextErrors.preferredDate = "Preferred date cannot be in the past.";
    }
    if (!preferredTimeSlot) {
      nextErrors.preferredTimeSlot = "Please select a preferred time slot.";
    }
    setFieldErrors((prev) => ({ ...prev, ...nextErrors }));
    return Object.keys(nextErrors).length === 0;
  }

  function handleContinue() {
    setStepError(null);
    if (step === 1) {
      if (selectedItems.length === 0) {
        setStepError("Please select at least one waste category to continue.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      if (validateStep2()) setStep(3);
    } else if (step === 3) {
      if (validateStep3()) setStep(4);
    }
  }

  async function handleSubmit() {
    if (!userId || isSubmitting || isUploading) return;

    setSubmitError(null);
    setIsSubmitting(true);

    try {
      const items = [];
      for (const item of selectedItems) {
        let imageUrl: string | undefined;

        if (item.imageFile) {
          setIsUploading(true);
          try {
            const uploaded = await uploadToCloudinary(item.imageFile);
            imageUrl = uploaded.url;
          } catch (uploadError) {
            const categoryName = categoryById(item.categoryId)?.name ?? "an item";
            throw new Error(
              `Image upload failed for ${categoryName}: ${
                uploadError instanceof Error
                  ? uploadError.message
                  : "Please try again."
              }`
            );
          } finally {
            setIsUploading(false);
          }
        }

        items.push({
          categoryId: item.categoryId,
          estimatedWeightKg: Number(item.estimatedWeightKg),
          ...(item.description.trim()
            ? { description: item.description.trim() }
            : {}),
          ...(imageUrl ? { image: imageUrl } : {}),
        });
      }

      const created = await createCustomerRequest({
        customerId: userId,
        items,
        address: address.trim(),
        areaId,
        preferredDate: new Date(`${preferredDate}T00:00:00`).toISOString(),
        preferredTimeSlot,
        ...(instructions.trim() ? { instructions: instructions.trim() } : {}),
      });

      setSubmittedRequest(created);
      setStep(5);
    } catch (submitError) {
      console.error("Pickup request failed:", submitError);
      setSubmitError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while submitting your request. Please try again."
      );
    } finally {
      setIsSubmitting(false);
      setIsUploading(false);
    }
  }

  function resetWizard() {
    for (const item of selectedItems) {
      if (item.imagePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(item.imagePreview);
      }
    }
    setSelectedItems([]);
    setFieldErrors({});
    setStepError(null);
    setSubmitError(null);
    setAddress("");
    setAreaId("");
    setPreferredDate("");
    setPreferredTimeSlot("");
    setInstructions("");
    setSubmittedRequest(null);
    setStep(1);
  }

  const isBusy = isSubmitting || isUploading;
  const submitButtonLabel = isUploading
    ? "Uploading images…"
    : isSubmitting
      ? "Submitting…"
      : "Submit Request";

  if (isSessionPending) {
    return (
      <section aria-label="Loading pickup form">
        <div className="h-9 w-64 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 h-96 animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0 max-w-4xl">
      <h1 className="text-3xl font-bold">Request Waste Collection</h1>
      <p className="mt-2 text-muted-foreground">
        Select your waste categories, tell us where to collect it from, and
        we&apos;ll take care of the rest.
      </p>

      {/* Stepper */}
      <ol className="mt-8 flex items-start" aria-label="Pickup request progress">
        {STEP_LABELS.map((label, index) => {
          const stepNumber = index + 1;
          const isCompleted = stepNumber < step;
          const isCurrent = stepNumber === step;
          return (
            <li key={label} className="flex min-w-0 flex-1 items-start last:flex-none">
              <div className="flex flex-col items-center gap-1.5">
                <span
                  className={cn(
                    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-colors",
                    isCompleted &&
                      "border-emerald-600 bg-emerald-600 text-white",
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
                    stepNumber
                  )}
                </span>
                <span
                  className={cn(
                    "hidden text-center text-xs font-medium sm:block",
                    isCurrent ? "text-foreground" : "text-muted-foreground"
                  )}
                >
                  {label}
                </span>
              </div>
              {stepNumber < STEP_LABELS.length ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "mx-2 mt-4 h-0.5 flex-1 rounded-full",
                    stepNumber < step ? "bg-emerald-600" : "bg-border"
                  )}
                />
              ) : null}
            </li>
          );
        })}
      </ol>

      {metaError ? (
        <Alert variant="destructive" className="mt-8">
          <AlertTitle>Failed to load form options</AlertTitle>
          <AlertDescription>
            {metaError}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadMeta()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : step === 5 && submittedRequest ? (
        /* Step 5: Confirmation */
        <Card className="mt-8 shadow-sm">
          <CardContent className="flex flex-col items-center px-6 py-10 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
              <CircleCheck className="h-9 w-9" aria-hidden="true" />
            </span>
            <h2 className="mt-5 text-2xl font-bold">Request submitted successfully!</h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
              Your request number is{" "}
              <span className="font-mono font-bold text-foreground">
                {submittedRequest.requestNumber}
              </span>
              . Our team will review it and assign an operator shortly.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Estimated fee:{" "}
              <span className="font-semibold text-foreground">
                {formatMoney(Number(submittedRequest.estimatedPrice))}
              </span>{" "}
              · {formatDateInput(preferredDate)} · {preferredTimeSlot}
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <Button asChild className="bg-emerald-600 text-white hover:bg-emerald-700">
                <Link href="/dashboard/requests">
                  View My Requests
                  <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={resetWizard}>
                Book Another Pickup
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="mt-8 shadow-sm">
          <CardContent className="pt-6">
            {stepError ? (
              <Alert variant="destructive" className="mb-5">
                <AlertDescription>{stepError}</AlertDescription>
              </Alert>
            ) : null}

            {isLoadingMeta ? (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading categories">
                {[0, 1, 2].map((index) => (
                  <div
                    key={index}
                    aria-hidden="true"
                    className="h-44 animate-pulse rounded-xl bg-muted"
                  />
                ))}
              </div>
            ) : step === 1 ? (
              /* Step 1: pick categories */
              categories.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No active waste categories are available right now. Please check
                  back later.
                </p>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.map((category) => {
                    const isSelected = selectedItems.some(
                      (item) => item.categoryId === category._id
                    );
                    return (
                      <button
                        key={category._id}
                        type="button"
                        onClick={() => toggleCategory(category)}
                        aria-pressed={isSelected}
                        className={cn(
                          "relative rounded-xl border bg-card p-4 text-left shadow-sm transition-all hover:border-emerald-600/40 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                          isSelected &&
                            "border-emerald-600 bg-emerald-600/5 ring-1 ring-emerald-600"
                        )}
                      >
                        {isSelected ? (
                          <span className="absolute right-3 top-3 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-600 text-white">
                            <Check className="h-4 w-4" aria-hidden="true" />
                          </span>
                        ) : null}
                        {category.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={category.imageUrl}
                            alt=""
                            className="mb-3 h-24 w-full rounded-lg border object-cover"
                          />
                        ) : (
                          <span className="mb-3 flex h-24 w-full items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                            <Recycle className="h-8 w-8" aria-hidden="true" />
                          </span>
                        )}
                        <span className="block font-semibold">{category.name}</span>
                        <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                          {category.description}
                        </span>
                        <span className="mt-2 block text-sm font-medium text-emerald-700 dark:text-emerald-300">
                          ৳{Number(category.pricePerKg).toFixed(2)} /kg
                        </span>
                      </button>
                    );
                  })}
                </div>
              )
            ) : step === 2 ? (
              /* Step 2: per-category weight / description / image */
              <div className="space-y-4">
                {selectedItems.map((item) => {
                  const category = categoryById(item.categoryId);
                  const weightError = fieldErrors[`weight-${item.categoryId}`];
                  const imageError = fieldErrors[`image-${item.categoryId}`];
                  const parsedWeight = Number(item.estimatedWeightKg);
                  const lineEstimate =
                    Number.isFinite(parsedWeight) && parsedWeight > 0 && category
                      ? parsedWeight * Number(category.pricePerKg)
                      : null;

                  return (
                    <div
                      key={item.categoryId}
                      className="rounded-xl border bg-card p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-semibold">{category?.name}</h3>
                        <span className="text-sm text-muted-foreground">
                          ৳{Number(category?.pricePerKg ?? 0).toFixed(2)} /kg
                        </span>
                      </div>

                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <div className="space-y-2">
                          <Label htmlFor={`weight-${item.categoryId}`}>
                            Estimated weight (kg)
                          </Label>
                          <Input
                            id={`weight-${item.categoryId}`}
                            name={`weight-${item.categoryId}`}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="any"
                            placeholder="e.g. 5"
                            value={item.estimatedWeightKg}
                            onChange={(event) => {
                              updateSelectedItem(item.categoryId, {
                                estimatedWeightKg: event.target.value,
                              });
                              setFieldErrors((prev) => {
                                const next = { ...prev };
                                delete next[`weight-${item.categoryId}`];
                                return next;
                              });
                            }}
                            aria-invalid={Boolean(weightError)}
                            aria-describedby={
                              weightError ? `weight-${item.categoryId}-error` : undefined
                            }
                            className={weightError ? "border-destructive focus-visible:ring-destructive" : undefined}
                          />
                          {weightError ? (
                            <p
                              id={`weight-${item.categoryId}-error`}
                              className="text-sm text-destructive"
                            >
                              {weightError}
                            </p>
                          ) : lineEstimate !== null ? (
                            <p className="text-xs text-muted-foreground">
                              Estimated: {formatMoney(lineEstimate)}
                            </p>
                          ) : null}
                        </div>

                        <div className="space-y-2">
                          <Label htmlFor={`description-${item.categoryId}`}>
                            Description (optional)
                          </Label>
                          <Input
                            id={`description-${item.categoryId}`}
                            name={`description-${item.categoryId}`}
                            type="text"
                            placeholder="e.g. Sorted plastic bottles"
                            value={item.description}
                            onChange={(event) =>
                              updateSelectedItem(item.categoryId, {
                                description: event.target.value,
                              })
                            }
                          />
                        </div>
                      </div>

                      <div className="mt-4 space-y-2">
                        <Label htmlFor={`image-${item.categoryId}`}>
                          Image (optional)
                        </Label>
                        <Input
                          id={`image-${item.categoryId}`}
                          name={`image-${item.categoryId}`}
                          type="file"
                          accept="image/*"
                          onChange={(event) => handleItemImageChange(item.categoryId, event)}
                          aria-invalid={Boolean(imageError)}
                          aria-describedby={imageError ? `image-${item.categoryId}-error` : undefined}
                          className={imageError ? "border-destructive focus-visible:ring-destructive" : undefined}
                        />
                        {item.imagePreview ? (
                          <div className="relative overflow-hidden rounded-xl border">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={item.imagePreview}
                              alt={`Preview for ${category?.name ?? "selected category"}`}
                              className="h-36 w-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={() => removeItemImage(item.categoryId)}
                              aria-label={`Remove image for ${category?.name ?? "category"}`}
                              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                            >
                              <X className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        ) : (
                          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                            <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                            PNG, JPG or WebP, up to 5 MB.
                          </p>
                        )}
                        {imageError ? (
                          <p
                            id={`image-${item.categoryId}-error`}
                            className="text-sm text-destructive"
                          >
                            {imageError}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : step === 3 ? (
              /* Step 3: pickup info */
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="address">Pickup Address</Label>
                  <Textarea
                    id="address"
                    name="address"
                    placeholder="House / building, road, landmark…"
                    value={address}
                    onChange={(event) => {
                      setAddress(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.address;
                        return next;
                      });
                    }}
                    aria-invalid={Boolean(fieldErrors.address)}
                    aria-describedby={fieldErrors.address ? "address-error" : undefined}
                    className={fieldErrors.address ? "border-destructive focus-visible:ring-destructive" : undefined}
                  />
                  {fieldErrors.address ? (
                    <p id="address-error" className="text-sm text-destructive">
                      {fieldErrors.address}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="areaId">Service Area</Label>
                    <Select value={areaId} onValueChange={setAreaId}>
                      <SelectTrigger
                        id="areaId"
                        aria-label="Service area"
                        aria-invalid={Boolean(fieldErrors.areaId)}
                        className={cn(
                          fieldErrors.areaId &&
                            "border-destructive focus-visible:ring-destructive"
                        )}
                      >
                        <SelectValue placeholder="Select your area" />
                      </SelectTrigger>
                      <SelectContent>
                        {areas.map((area) => (
                          <SelectItem key={area._id} value={area._id}>
                            {area.name} — {area.city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {fieldErrors.areaId ? (
                      <p className="text-sm text-destructive">{fieldErrors.areaId}</p>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="preferredDate">Preferred Date</Label>
                    <Input
                      id="preferredDate"
                      name="preferredDate"
                      type="date"
                      min={today}
                      value={preferredDate}
                      onChange={(event) => {
                        setPreferredDate(event.target.value);
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.preferredDate;
                          return next;
                        });
                      }}
                      aria-invalid={Boolean(fieldErrors.preferredDate)}
                      aria-describedby={
                        fieldErrors.preferredDate ? "preferredDate-error" : undefined
                      }
                      className={cn(
                        fieldErrors.preferredDate &&
                          "border-destructive focus-visible:ring-destructive"
                      )}
                    />
                    {fieldErrors.preferredDate ? (
                      <p id="preferredDate-error" className="text-sm text-destructive">
                        {fieldErrors.preferredDate}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="preferredTimeSlot">Preferred Time Slot</Label>
                  <Select
                    value={preferredTimeSlot}
                    onValueChange={setPreferredTimeSlot}
                  >
                    <SelectTrigger
                      id="preferredTimeSlot"
                      aria-label="Preferred time slot"
                      aria-invalid={Boolean(fieldErrors.preferredTimeSlot)}
                      className={cn(
                        fieldErrors.preferredTimeSlot &&
                          "border-destructive focus-visible:ring-destructive"
                      )}
                    >
                      <SelectValue placeholder="Select a time slot" />
                    </SelectTrigger>
                    <SelectContent>
                      {TIME_SLOTS.map((slot) => (
                        <SelectItem key={slot} value={slot}>
                          {slot}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {fieldErrors.preferredTimeSlot ? (
                    <p className="text-sm text-destructive">
                      {fieldErrors.preferredTimeSlot}
                    </p>
                  ) : null}
                </div>

                <div className="space-y-2">
                  <Label htmlFor="instructions">Instructions (optional)</Label>
                  <Textarea
                    id="instructions"
                    name="instructions"
                    placeholder="e.g. Call on arrival, gate code, where bags are kept…"
                    value={instructions}
                    onChange={(event) => setInstructions(event.target.value)}
                  />
                </div>
              </div>
            ) : (
              /* Step 4: review */
              <div className="space-y-5">
                {submitError ? (
                  <Alert variant="destructive">
                    <AlertTitle>Couldn&apos;t submit your request</AlertTitle>
                    <AlertDescription>{submitError}</AlertDescription>
                  </Alert>
                ) : null}

                <div className="overflow-hidden rounded-xl border">
                  {selectedItems.map((item) => {
                    const category = categoryById(item.categoryId);
                    const weight = Number(item.estimatedWeightKg) || 0;
                    const unitPrice = Number(category?.pricePerKg) || 0;
                    const preview = item.imagePreview || category?.imageUrl;
                    return (
                      <div
                        key={item.categoryId}
                        className="flex items-center gap-3 border-b p-4 last:border-b-0"
                      >
                        {preview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={preview}
                            alt=""
                            className="h-12 w-12 shrink-0 rounded-lg border object-cover"
                          />
                        ) : (
                          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                            <Recycle className="h-6 w-6" aria-hidden="true" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{category?.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {weight} kg × {formatMoney(unitPrice)}
                            {item.description ? ` · ${item.description}` : ""}
                          </p>
                        </div>
                        <p className="shrink-0 font-semibold">
                          {formatMoney(weight * unitPrice)}
                        </p>
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between bg-muted/50 px-4 py-3">
                    <span className="font-semibold">Estimated Collection Fee</span>
                    <span className="text-lg font-bold">{formatMoney(totals.price)}</span>
                  </div>
                </div>

                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-muted-foreground">Pickup Address</dt>
                    <dd className="mt-0.5">{address}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted-foreground">Service Area</dt>
                    <dd className="mt-0.5">
                      {selectedArea
                        ? `${selectedArea.name} · ${selectedArea.city}`
                        : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted-foreground">Preferred Date</dt>
                    <dd className="mt-0.5">{formatDateInput(preferredDate)}</dd>
                  </div>
                  <div>
                    <dt className="font-medium text-muted-foreground">Preferred Time</dt>
                    <dd className="mt-0.5">{preferredTimeSlot}</dd>
                  </div>
                  {instructions.trim() ? (
                    <div className="sm:col-span-2">
                      <dt className="font-medium text-muted-foreground">Instructions</dt>
                      <dd className="mt-0.5">{instructions.trim()}</dd>
                    </div>
                  ) : null}
                </dl>

                <p className="text-xs text-muted-foreground">
                  The final fee is confirmed by the admin when your request is
                  approved.
                </p>
              </div>
            )}

            {/* Step navigation */}
            {step < 5 ? (
              <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((prev) => Math.max(prev - 1, 1))}
                  disabled={step === 1 || isBusy}
                >
                  <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
                  Back
                </Button>

                {step < 4 ? (
                  <Button
                    type="button"
                    onClick={handleContinue}
                    disabled={isLoadingMeta}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Continue
                    <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button
                    type="button"
                    onClick={() => void handleSubmit()}
                    disabled={isBusy}
                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    {isBusy ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                        {submitButtonLabel}
                      </>
                    ) : (
                      <>
                        <Truck className="mr-2 h-4 w-4" aria-hidden="true" />
                        Submit Request
                      </>
                    )}
                  </Button>
                )}
              </div>
            ) : null}
          </CardContent>
        </Card>
      )}
    </section>
  );
}
