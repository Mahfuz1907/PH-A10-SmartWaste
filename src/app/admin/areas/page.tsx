"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { Eye, Loader2, MapPin, Pencil, Plus, Power, Search, Trash2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import {
  createArea,
  deleteArea,
  getAreas,
  updateArea,
  type Area,
} from "@/lib/actions/area";
import { cn } from "@/lib/utils";

interface AreaFormValues {
  name: string;
  city: string;
  description: string;
  isActive: boolean;
}

type AreaFormErrors = Partial<Record<keyof AreaFormValues, string>>;

type StatusFilter = "all" | "active" | "inactive";

const INITIAL_VALUES: AreaFormValues = {
  name: "",
  city: "",
  description: "",
  isActive: true,
};

function validateArea(values: AreaFormValues): AreaFormErrors {
  const errors: AreaFormErrors = {};

  if (!values.name.trim()) {
    errors.name = "Area name is required.";
  } else if (values.name.trim().length < 2) {
    errors.name = "Area name must be at least 2 characters.";
  }

  if (!values.city.trim()) {
    errors.city = "City (or district) is required.";
  }

  if (values.description.trim().length > 500) {
    errors.description = "Description must be 500 characters or less.";
  }

  return errors;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function AdminAreasPage() {
  const [areas, setAreas] = useState<Area[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingArea, setEditingArea] = useState<Area | null>(null);
  const [values, setValues] = useState<AreaFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<AreaFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [viewingArea, setViewingArea] = useState<Area | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingArea, setDeletingArea] = useState<Area | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isEditing = Boolean(editingArea);

  const loadAreas = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await getAreas();
      setAreas(data);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Failed to load areas."
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadAreas();
  }, [loadAreas]);

  const filteredAreas = areas.filter((area) => {
    if (statusFilter === "active" && !area.isActive) return false;
    if (statusFilter === "inactive" && area.isActive) return false;

    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [area.name, area.city, area.description].some((field) =>
      field.toLowerCase().includes(query)
    );
  });

  function resetForm() {
    setEditingArea(null);
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError(null);
  }

  function handleDialogOpenChange(open: boolean) {
    if (!open && isSaving) return;
    setDialogOpen(open);
    if (!open) resetForm();
  }

  function openCreateDialog() {
    resetForm();
    setDialogOpen(true);
  }

  function openEditDialog(area: Area) {
    setEditingArea(area);
    setValues({
      name: area.name,
      city: area.city,
      description: area.description ?? "",
      isActive: area.isActive,
    });
    setErrors({});
    setSubmitError(null);
    setDialogOpen(true);
  }

  async function handleToggleActive(area: Area) {
    if (togglingId) return;
    setTogglingId(area._id);
    try {
      await updateArea(area._id, { isActive: !area.isActive });
      toast.success(area.isActive ? "Area deactivated" : "Area activated");
      await loadAreas();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update area status."
      );
    } finally {
      setTogglingId(null);
    }
  }

  function handleChange(
    event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) {
    const { name, value } = event.target;
    const field = name as keyof AreaFormValues;

    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const validationErrors = validateArea(values);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitError(null);
      return;
    }

    setSubmitError(null);
    setIsSaving(true);

    try {
      const payload = {
        name: values.name.trim(),
        city: values.city.trim(),
        description: values.description.trim(),
        isActive: values.isActive,
      };

      if (editingArea) {
        await updateArea(editingArea._id, payload);
        toast.success("Area updated successfully");
      } else {
        await createArea(payload);
        toast.success("Area created successfully");
      }

      setDialogOpen(false);
      resetForm();
      await loadAreas();
    } catch (submitError) {
      console.error("Area save failed:", submitError);
      setSubmitError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while saving the area. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingArea || isDeleting) return;

    setIsDeleting(true);
    try {
      const result = await deleteArea(deletingArea._id);
      toast.success(
        result.action === "deactivated"
          ? result.message || "Area has been deactivated."
          : result.message || "Area deleted successfully."
      );
      setDeletingArea(null);
      await loadAreas();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete the area."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const fieldErrorClass = (field: keyof AreaFormErrors) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive" : undefined;

  return (
    <section className="min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Collection Areas</h1>
          <p className="mt-2 text-muted-foreground">
            Manage the cities and districts where pickups are available.
          </p>
        </div>
        <Button
          onClick={openCreateDialog}
          className="shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Add Area
        </Button>
      </div>

      {/* List area: loading / error / empty / search + filtered table */}
      {isLoadingList ? (
        <div role="status" aria-label="Loading areas" className="mt-8 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
          <span className="sr-only">Loading areas…</span>
        </div>
      ) : listError ? (
        <Alert variant="destructive" className="mt-8">
          <AlertTitle>Failed to load areas</AlertTitle>
          <AlertDescription>
            {listError}
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadAreas()}
              >
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : areas.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
            <MapPin className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold">No collection areas yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Add your first service area with its city — customers will only see
            active areas when booking a pickup.
          </p>
          <Button
            onClick={openCreateDialog}
            className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add First Area
          </Button>
        </div>
      ) : (
        <div className="mt-8">
          {/* Search + status filter */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by area, city or description…"
                aria-label="Search areas"
                className="pl-9"
              />
            </div>
            <Select
              value={statusFilter}
              onValueChange={(value) => setStatusFilter(value as StatusFilter)}
            >
              <SelectTrigger className="w-full sm:w-[180px]" aria-label="Filter by status">
                <SelectValue placeholder="All statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="active">Active</SelectItem>
                <SelectItem value="inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-base font-semibold">All collection areas</h2>
            <Badge variant="secondary">{filteredAreas.length}</Badge>
          </div>

          {filteredAreas.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
              <h3 className="font-semibold">No areas match your filters</h3>
              <p className="mt-2 max-w-sm text-sm text-muted-foreground">
                Try a different search term or status filter.
              </p>
              <Button
                type="button"
                variant="outline"
                className="mt-5"
                onClick={() => {
                  setSearch("");
                  setStatusFilter("all");
                }}
              >
                Clear filters
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border bg-card">
              <Table className="min-w-[680px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Area</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredAreas.map((area) => (
                    <TableRow key={area._id}>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                            <MapPin className="h-5 w-5" aria-hidden="true" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {area.name}
                            </span>
                            <span className="block max-w-[200px] truncate text-xs text-muted-foreground">
                              {area.city}
                            </span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="max-w-[320px]">
                        <span className="block truncate text-muted-foreground">
                          {area.description || "—"}
                        </span>
                      </TableCell>
                      <TableCell>
                        {area.isActive ? (
                          <Badge className="border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90">
                            Active
                          </Badge>
                        ) : (
                          <Badge variant="secondary">Inactive</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`View ${area.name}`}
                            onClick={() => setViewingArea(area)}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Edit ${area.name}`}
                            onClick={() => openEditDialog(area)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn(
                              "h-8 w-8",
                              !area.isActive &&
                                "text-emerald-700 hover:text-emerald-700 dark:text-emerald-300"
                            )}
                            aria-label={`${area.isActive ? "Deactivate" : "Activate"} ${area.name}`}
                            disabled={togglingId === area._id}
                            onClick={() => void handleToggleActive(area)}
                          >
                            {togglingId === area._id ? (
                              <Loader2
                                className="h-4 w-4 animate-spin"
                                aria-hidden="true"
                              />
                            ) : (
                              <Power className="h-4 w-4" aria-hidden="true" />
                            )}
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            aria-label={`Delete ${area.name}`}
                            onClick={() => setDeletingArea(area)}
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

      {/* Add / Edit Area dialog */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Area" : "Add Area"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update this collection area's details and visibility."
                : "Add a new service area. Customers only see active areas when booking."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {submitError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t save area</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="name">Area Name</Label>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. Mirpur 10"
                  value={values.name}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  className={fieldErrorClass("name")}
                />
                {errors.name ? (
                  <p id="name-error" className="text-sm text-destructive">
                    {errors.name}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="city">City / District</Label>
                <Input
                  id="city"
                  name="city"
                  type="text"
                  autoComplete="off"
                  placeholder="e.g. Dhaka"
                  value={values.city}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.city)}
                  aria-describedby={errors.city ? "city-error" : undefined}
                  className={fieldErrorClass("city")}
                />
                {errors.city ? (
                  <p id="city-error" className="text-sm text-destructive">
                    {errors.city}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Short description of the service area (optional)"
                value={values.description}
                onChange={handleChange}
                disabled={isSaving}
                aria-invalid={Boolean(errors.description)}
                aria-describedby={errors.description ? "description-error" : undefined}
                className={fieldErrorClass("description")}
              />
              {errors.description ? (
                <p id="description-error" className="text-sm text-destructive">
                  {errors.description}
                </p>
              ) : null}
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
              <div>
                <Label htmlFor="isActive">Active</Label>
                <p className="mt-1 text-xs text-muted-foreground">
                  {values.isActive
                    ? "Visible to customers when booking a pickup."
                    : "Hidden from customers until re-activated."}
                </p>
              </div>
              <Switch
                id="isActive"
                checked={values.isActive}
                onCheckedChange={(checked) =>
                  setValues((prev) => ({ ...prev, isActive: checked }))
                }
                disabled={isSaving}
                aria-label="Area active"
                className="data-[state=checked]:bg-emerald-600"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDialogOpenChange(false)}
                disabled={isSaving}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSaving}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving…
                  </>
                ) : isEditing ? (
                  "Update Area"
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Add Area
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Area dialog */}
      <Dialog
        open={Boolean(viewingArea)}
        onOpenChange={(open) => {
          if (!open) setViewingArea(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Area Details</DialogTitle>
            <DialogDescription>Details for this collection area.</DialogDescription>
          </DialogHeader>

          {viewingArea ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                  <MapPin className="h-7 w-7" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-lg font-semibold">{viewingArea.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {viewingArea.city}
                  </p>
                </div>
                {viewingArea.isActive ? (
                  <Badge className="border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90">
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary">Inactive</Badge>
                )}
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-muted-foreground">Area name</dt>
                  <dd className="mt-0.5 font-semibold">{viewingArea.name}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">City / District</dt>
                  <dd className="mt-0.5">{viewingArea.city}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium text-muted-foreground">Description</dt>
                  <dd className="mt-0.5">{viewingArea.description || "—"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Created</dt>
                  <dd className="mt-0.5">{formatDate(viewingArea.createdAt)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Last updated</dt>
                  <dd className="mt-0.5">{formatDate(viewingArea.updatedAt)}</dd>
                </div>
              </dl>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingArea(null)}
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
        open={Boolean(deletingArea)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingArea(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete area?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">{deletingArea?.name}</span>
              ? If this area is used by existing collection requests, it will be
              deactivated instead of permanently deleted. This action cannot be
              undone.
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
