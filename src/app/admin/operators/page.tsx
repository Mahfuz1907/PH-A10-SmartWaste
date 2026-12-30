"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ClipboardList,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Power,
  Search,
  Trash2,
  Users,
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
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createOperator,
  deleteOperator,
  getOperatorById,
  getOperators,
  updateOperator,
  type Operator,
  type OperatorDetails,
} from "@/lib/actions/operator";
import { cn } from "@/lib/utils";

interface OperatorFormValues {
  fullName: string;
  email: string;
  phone: string;
  temporaryPassword: string;
  isActive: boolean;
}

type OperatorFormErrors = Partial<Record<keyof OperatorFormValues, string>>;

type StatusFilter = "all" | "active" | "inactive";

const INITIAL_VALUES: OperatorFormValues = {
  fullName: "",
  email: "",
  phone: "",
  temporaryPassword: "",
  isActive: true,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s().-]{7,20}$/;

function validateOperator(
  values: OperatorFormValues,
  isEditing: boolean
): OperatorFormErrors {
  const errors: OperatorFormErrors = {};

  if (!values.fullName.trim()) {
    errors.fullName = "Full name is required.";
  } else if (values.fullName.trim().length < 2) {
    errors.fullName = "Full name must be at least 2 characters.";
  }

  if (!values.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  const phoneDigits = values.phone.replace(/\D/g, "");
  if (!values.phone.trim()) {
    errors.phone = "Phone number is required.";
  } else if (
    !PHONE_PATTERN.test(values.phone.trim()) ||
    phoneDigits.length < 7 ||
    phoneDigits.length > 15
  ) {
    errors.phone = "Enter a valid phone number.";
  }

  if (!isEditing && !values.temporaryPassword) {
    errors.temporaryPassword = "Temporary password is required.";
  } else if (values.temporaryPassword && values.temporaryPassword.length < 6) {
    errors.temporaryPassword = "Temporary password must be at least 6 characters.";
  }

  return errors;
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "?";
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

function statusBadgeClass(status: string): string {
  if (status === "completed") {
    return "border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90";
  }
  if (["picked_up", "delivered_to_center", "recycled"].includes(status)) {
    return "border-transparent bg-teal-600 text-white hover:bg-teal-600/90";
  }
  if (["cancelled", "rejected"].includes(status)) {
    return "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/90";
  }
  return "border-transparent bg-amber-500 text-white hover:bg-amber-500/90";
}

export default function AdminOperatorsPage() {
  const [operators, setOperators] = useState<Operator[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingOperator, setEditingOperator] = useState<Operator | null>(null);
  const [values, setValues] = useState<OperatorFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<OperatorFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [operatorDetails, setOperatorDetails] = useState<OperatorDetails | null>(null);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingOperator, setDeletingOperator] = useState<Operator | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const isEditing = Boolean(editingOperator);

  const loadOperators = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await getOperators();
      setOperators(data);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Failed to load operators."
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadOperators();
  }, [loadOperators]);

  const filteredOperators = operators.filter((operator) => {
    if (statusFilter === "active" && !operator.isActive) return false;
    if (statusFilter === "inactive" && operator.isActive) return false;

    const query = search.trim().toLowerCase();
    if (!query) return true;
    return [operator.fullName, operator.email, operator.phone].some((field) =>
      field.toLowerCase().includes(query)
    );
  });

  function resetForm() {
    setEditingOperator(null);
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError(null);
    setShowPassword(false);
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

  function openEditDialog(operator: Operator) {
    setEditingOperator(operator);
    setValues({
      fullName: operator.fullName,
      email: operator.email,
      phone: operator.phone,
      temporaryPassword: "",
      isActive: operator.isActive,
    });
    setErrors({});
    setSubmitError(null);
    setShowPassword(false);
    setDialogOpen(true);
  }

  async function handleViewOperator(operator: Operator) {
    setIsLoadingDetails(true);
    setOperatorDetails(null);
    try {
      const details = await getOperatorById(operator._id);
      setOperatorDetails(details);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to load operator details."
      );
    } finally {
      setIsLoadingDetails(false);
    }
  }

  async function handleToggleActive(operator: Operator) {
    if (togglingId) return;
    setTogglingId(operator._id);
    try {
      await updateOperator(operator._id, { isActive: !operator.isActive });
      toast.success(
        operator.isActive ? "Operator deactivated" : "Operator activated"
      );
      await loadOperators();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to update operator status."
      );
    } finally {
      setTogglingId(null);
    }
  }

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    const field = name as keyof OperatorFormValues;

    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    const validationErrors = validateOperator(values, isEditing);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitError(null);
      return;
    }

    setSubmitError(null);
    setIsSaving(true);

    try {
      if (editingOperator) {
        await updateOperator(editingOperator._id, {
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          isActive: values.isActive,
          ...(values.temporaryPassword
            ? { temporaryPassword: values.temporaryPassword }
            : {}),
        });
        toast.success("Operator updated successfully");
      } else {
        await createOperator({
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          temporaryPassword: values.temporaryPassword,
        });
        toast.success("Operator created successfully");
      }

      setDialogOpen(false);
      resetForm();
      await loadOperators();
    } catch (submitError) {
      console.error("Operator save failed:", submitError);
      setSubmitError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while saving the operator. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingOperator || isDeleting) return;

    setIsDeleting(true);
    try {
      const result = await deleteOperator(deletingOperator._id);
      toast.success(
        result.action === "deactivated"
          ? result.message || "Operator has been deactivated."
          : result.message || "Operator deleted successfully."
      );
      setDeletingOperator(null);
      await loadOperators();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete the operator."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const fieldErrorClass = (field: keyof OperatorFormErrors) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive" : undefined;

  const detailsStats = operatorDetails
    ? [
        { label: "Total Assigned", value: operatorDetails.stats.totalAssigned },
        { label: "Pending", value: operatorDetails.stats.pending },
        { label: "In Progress", value: operatorDetails.stats.inProgress },
        { label: "Completed", value: operatorDetails.stats.completed },
        {
          label: "Total Weight",
          value: `${operatorDetails.stats.totalWeightKg.toFixed(1)} kg`,
        },
        {
          label: "Total Earnings",
          value: `৳${operatorDetails.stats.totalEarnings.toFixed(2)}`,
        },
      ]
    : [];

  return (
    <section className="min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Operators</h1>
          <p className="mt-2 text-muted-foreground">
            Manage collectors and pickup agents, their accounts, and activity.
          </p>
        </div>
        <Button
          onClick={openCreateDialog}
          className="shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Add Operator
        </Button>
      </div>

      {/* List area: loading / error / empty / search + filtered table */}
      {isLoadingList ? (
        <div role="status" aria-label="Loading operators" className="mt-8 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
          <span className="sr-only">Loading operators…</span>
        </div>
      ) : listError ? (
        <Alert variant="destructive" className="mt-8">
          <AlertTitle>Failed to load operators</AlertTitle>
          <AlertDescription>
            {listError}
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadOperators()}
              >
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : operators.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
            <Users className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold">No operators yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Add your first collector or pickup agent with a temporary password —
            they can be assigned pickups right away.
          </p>
          <Button
            onClick={openCreateDialog}
            className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add First Operator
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
                placeholder="Search by name, email or phone…"
                aria-label="Search operators"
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
            <h2 className="text-base font-semibold">All operators</h2>
            <Badge variant="secondary">{filteredOperators.length}</Badge>
          </div>

          {filteredOperators.length === 0 ? (
            <div className="flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-12 text-center">
              <h3 className="font-semibold">No operators match your filters</h3>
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
              <Table className="min-w-[760px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Operator</TableHead>
                    <TableHead>Phone</TableHead>
                    <TableHead>Assigned Requests</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredOperators.map((operator) => (
                    <TableRow key={operator._id}>
                      <TableCell>
                        <div className="flex min-w-0 items-center gap-3">
                          <span
                            aria-hidden="true"
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-sm font-semibold text-emerald-800 dark:text-emerald-300"
                          >
                            {getInitials(operator.fullName)}
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate font-medium">
                              {operator.fullName}
                            </span>
                            <span className="block max-w-[220px] truncate text-xs text-muted-foreground">
                              {operator.email}
                            </span>
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap">{operator.phone}</TableCell>
                      <TableCell className="whitespace-nowrap font-medium">
                        {operator.assignedRequestCount ?? 0}
                      </TableCell>
                      <TableCell>
                        {operator.isActive ? (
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
                            aria-label={`View ${operator.fullName}`}
                            onClick={() => void handleViewOperator(operator)}
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            aria-label={`Edit ${operator.fullName}`}
                            onClick={() => openEditDialog(operator)}
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className={cn(
                              "h-8 w-8",
                              !operator.isActive &&
                                "text-emerald-700 hover:text-emerald-700 dark:text-emerald-300"
                            )}
                            aria-label={`${operator.isActive ? "Deactivate" : "Activate"} ${operator.fullName}`}
                            disabled={togglingId === operator._id}
                            onClick={() => void handleToggleActive(operator)}
                          >
                            {togglingId === operator._id ? (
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
                            aria-label={`Delete ${operator.fullName}`}
                            onClick={() => setDeletingOperator(operator)}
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

      {/* Add / Edit Operator dialog */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Operator" : "Add Operator"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update this operator's details. Leave the password field blank to keep the current password."
                : "Create an operator account with a temporary password they must change on first login."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {submitError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t save operator</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="fullName">Full Name</Label>
              <Input
                id="fullName"
                name="fullName"
                type="text"
                autoComplete="off"
                placeholder="e.g. Rahim Uddin"
                value={values.fullName}
                onChange={handleChange}
                disabled={isSaving}
                aria-invalid={Boolean(errors.fullName)}
                aria-describedby={errors.fullName ? "fullName-error" : undefined}
                className={fieldErrorClass("fullName")}
              />
              {errors.fullName ? (
                <p id="fullName-error" className="text-sm text-destructive">
                  {errors.fullName}
                </p>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="off"
                  placeholder="rahim@example.com"
                  value={values.email}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={fieldErrorClass("email")}
                />
                {errors.email ? (
                  <p id="email-error" className="text-sm text-destructive">
                    {errors.email}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <Input
                  id="phone"
                  name="phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="off"
                  placeholder="+880 1XXXXXXXXX"
                  value={values.phone}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className={fieldErrorClass("phone")}
                />
                {errors.phone ? (
                  <p id="phone-error" className="text-sm text-destructive">
                    {errors.phone}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="temporaryPassword">
                {isEditing ? "Reset Temporary Password (optional)" : "Temporary Password"}
              </Label>
              <div className="relative">
                <Input
                  id="temporaryPassword"
                  name="temporaryPassword"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder={
                    isEditing ? "Leave blank to keep current password" : "Set a temporary password"
                  }
                  value={values.temporaryPassword}
                  onChange={handleChange}
                  disabled={isSaving}
                  aria-invalid={Boolean(errors.temporaryPassword)}
                  aria-describedby={
                    errors.temporaryPassword
                      ? "temporaryPassword-error"
                      : "temporaryPassword-hint"
                  }
                  className={cn("pr-10", fieldErrorClass("temporaryPassword"))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isSaving}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {errors.temporaryPassword ? (
                <p id="temporaryPassword-error" className="text-sm text-destructive">
                  {errors.temporaryPassword}
                </p>
              ) : (
                <p id="temporaryPassword-hint" className="text-xs text-muted-foreground">
                  {isEditing
                    ? "Only set a new password if resetting this operator's access."
                    : "Minimum 6 characters. The operator must change it on first login."}
                </p>
              )}
            </div>

            {isEditing ? (
              <div className="flex items-center justify-between gap-4 rounded-lg border p-3.5">
                <div>
                  <Label htmlFor="isActive">Active</Label>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {values.isActive
                      ? "Operator account is active."
                      : "Operator cannot be assigned pickups."}
                  </p>
                </div>
                <Switch
                  id="isActive"
                  checked={values.isActive}
                  onCheckedChange={(checked) =>
                    setValues((prev) => ({ ...prev, isActive: checked }))
                  }
                  disabled={isSaving}
                  aria-label="Operator active"
                  className="data-[state=checked]:bg-emerald-600"
                />
              </div>
            ) : null}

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
                  "Update Operator"
                ) : (
                  <>
                    <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                    Add Operator
                  </>
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Operator dialog */}
      <Dialog
        open={isLoadingDetails || Boolean(operatorDetails)}
        onOpenChange={(open) => {
          if (!open) {
            setOperatorDetails(null);
            setIsLoadingDetails(false);
          }
        }}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Operator Details</DialogTitle>
            <DialogDescription>Collector / pickup agent information and activity.</DialogDescription>
          </DialogHeader>

          {isLoadingDetails ? (
            <div className="flex flex-col items-center gap-3 py-10 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              <p className="text-sm">Loading operator details…</p>
            </div>
          ) : operatorDetails ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-lg font-semibold text-emerald-800 dark:text-emerald-300"
                >
                  {getInitials(operatorDetails.fullName)}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold">
                    {operatorDetails.fullName}
                  </p>
                  <p className="truncate text-sm text-muted-foreground">
                    {operatorDetails.email}
                  </p>
                </div>
                {operatorDetails.isActive ? (
                  <Badge className="ml-auto border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90">
                    Active
                  </Badge>
                ) : (
                  <Badge variant="secondary" className="ml-auto">
                    Inactive
                  </Badge>
                )}
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-muted-foreground">Phone</dt>
                  <dd className="mt-0.5">{operatorDetails.phone}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Role</dt>
                  <dd className="mt-0.5 capitalize">{operatorDetails.role || "operator"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Member since</dt>
                  <dd className="mt-0.5">{formatDate(operatorDetails.createdAt)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Last updated</dt>
                  <dd className="mt-0.5">{formatDate(operatorDetails.updatedAt)}</dd>
                </div>
                {operatorDetails.mustChangePassword ? (
                  <div className="sm:col-span-2">
                    <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300">
                      Temporary password — must change on first login
                    </Badge>
                  </div>
                ) : null}
              </dl>

              <div>
                <h3 className="font-semibold">Collection Statistics</h3>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {detailsStats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border bg-muted/40 p-3.5 text-center"
                    >
                      <p className="text-xl font-bold text-emerald-700 dark:text-emerald-300">
                        {stat.value}
                      </p>
                      <p className="mt-1 text-xs font-medium text-muted-foreground">
                        {stat.label}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold">Assigned Collection Requests</h3>
                {operatorDetails.assignedRequests.length === 0 ? (
                  <div className="mt-3 flex flex-col items-center rounded-xl border border-dashed px-6 py-8 text-center">
                    <ClipboardList
                      className="h-8 w-8 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <p className="mt-3 text-sm text-muted-foreground">
                      No collection requests assigned yet
                    </p>
                  </div>
                ) : (
                  <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto pr-1">
                    {operatorDetails.assignedRequests.map((request) => (
                      <li
                        key={request._id}
                        className="flex items-center justify-between gap-3 rounded-xl border p-3.5"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {typeof request.category === "object" &&
                            request.category !== null
                              ? request.category.name
                              : "Collection request"}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {formatDate(request.createdAt)}
                            {typeof request.weightKg === "number"
                              ? ` · ${request.weightKg} kg`
                              : ""}
                            {request.pickupAddress ? ` · ${request.pickupAddress}` : ""}
                          </p>
                        </div>
                        <Badge className={cn("shrink-0 capitalize", statusBadgeClass(request.status))}>
                          {request.status.replaceAll("_", " ")}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOperatorDetails(null)}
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
        open={Boolean(deletingOperator)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingOperator(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete operator?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deletingOperator?.fullName}
              </span>
              ? If this operator has existing collection records, the account will
              be deactivated instead of permanently deleted. This action cannot be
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
