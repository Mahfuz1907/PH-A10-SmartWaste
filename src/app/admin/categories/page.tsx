"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { Eye, ImagePlus, Loader2, Pencil, Plus, Recycle, Trash2, X } from "lucide-react";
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
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
  type Category,
} from "@/lib/actions/category";
import { uploadToCloudinary } from "@/lib/cloudinary";
import { cn } from "@/lib/utils";

interface CategoryFormValues {
  name: string;
  description: string;
  pricePerKg: string;
  isActive: boolean;
}

type CategoryFormErrors = Partial<Record<keyof CategoryFormValues | "image", string>>;

const INITIAL_VALUES: CategoryFormValues = {
  name: "",
  description: "",
  pricePerKg: "",
  isActive: true,
};

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function validateCategory(
  values: CategoryFormValues,
  imageFile: File | null,
  hasExistingImage: boolean
): CategoryFormErrors {
  const errors: CategoryFormErrors = {};

  if (!values.name.trim()) {
    errors.name = "Category name is required.";
  } else if (values.name.trim().length < 2) {
    errors.name = "Category name must be at least 2 characters.";
  }

  if (!values.description.trim()) {
    errors.description = "Description is required.";
  } else if (values.description.trim().length > 500) {
    errors.description = "Description must be 500 characters or less.";
  }

  if (!values.pricePerKg.trim()) {
    errors.pricePerKg = "Price per kg is required.";
  } else {
    const price = Number(values.pricePerKg);
    if (!Number.isFinite(price) || price <= 0) {
      errors.pricePerKg = "Enter a price greater than 0.";
    }
  }

  if (imageFile) {
    if (!imageFile.type.startsWith("image/")) {
      errors.image = "Please select an image file.";
    } else if (imageFile.size > MAX_IMAGE_SIZE_BYTES) {
      errors.image = "Image must be 5 MB or smaller.";
    }
  } else if (!hasExistingImage) {
    errors.image = "Category image is required.";
  }

  return errors;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [values, setValues] = useState<CategoryFormValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<CategoryFormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingImage, setExistingImage] = useState<{
    url: string;
    publicId: string;
  } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const [viewingCategory, setViewingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const isBusy = isUploading || isSaving;
  const isEditing = Boolean(editingCategory);

  const loadCategories = useCallback(async () => {
    setIsLoadingList(true);
    setListError(null);
    try {
      const data = await getCategories();
      setCategories(data);
    } catch (error) {
      setListError(
        error instanceof Error ? error.message : "Failed to load categories."
      );
    } finally {
      setIsLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  function resetForm() {
    if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setEditingCategory(null);
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError(null);
    setImageFile(null);
    setImagePreview(null);
    setExistingImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleDialogOpenChange(open: boolean) {
    if (!open && isBusy) return;
    setDialogOpen(open);
    if (!open) resetForm();
  }

  function openCreateDialog() {
    resetForm();
    setDialogOpen(true);
  }

  function openEditDialog(category: Category) {
    setEditingCategory(category);
    setValues({
      name: category.name,
      description: category.description,
      pricePerKg: String(category.pricePerKg),
      isActive: category.isActive,
    });
    setErrors({});
    setSubmitError(null);
    setImageFile(null);
    setExistingImage({
      url: category.imageUrl,
      publicId: category.imagePublicId ?? "",
    });
    setImagePreview(category.imageUrl || null);
    if (fileInputRef.current) fileInputRef.current.value = "";
    setDialogOpen(true);
  }

  function handleChange(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    const { name, value } = event.target;
    const field = name as keyof CategoryFormValues;

    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;

    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrors((prev) => ({ ...prev, image: "Please select an image file." }));
      event.target.value = "";
      return;
    }
    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setErrors((prev) => ({ ...prev, image: "Image must be 5 MB or smaller." }));
      event.target.value = "";
      return;
    }

    if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
    setErrors((prev) => ({ ...prev, image: undefined }));
  }

  function removeImage() {
    if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview);
    setImageFile(null);
    setImagePreview(null);
    setExistingImage(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isBusy) return;

    const validationErrors = validateCategory(values, imageFile, Boolean(existingImage));
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      setSubmitError(null);
      return;
    }

    setSubmitError(null);

    try {
      // Upload a newly picked image first; when editing without a new file,
      // the existing imageUrl/imagePublicId are preserved unchanged.
      let imageUrl = existingImage?.url ?? "";
      let imagePublicId = existingImage?.publicId ?? "";

      if (imageFile) {
        setIsUploading(true);
        const uploaded = await uploadToCloudinary(imageFile);
        imageUrl = uploaded.url;
        imagePublicId = uploaded.publicId;
        setIsUploading(false);
      }

      setIsSaving(true);
      const payload = {
        name: values.name.trim(),
        description: values.description.trim(),
        pricePerKg: Number(values.pricePerKg),
        imageUrl,
        imagePublicId,
        isActive: values.isActive,
      };

      if (editingCategory) {
        await updateCategory(editingCategory._id, payload);
        toast.success("Category updated successfully");
      } else {
        await createCategory(payload);
        toast.success("Category created successfully");
      }

      setDialogOpen(false);
      resetForm();
      await loadCategories();
    } catch (submitError) {
      console.error("Category save failed:", submitError);
      setSubmitError(
        submitError instanceof Error
          ? submitError.message
          : "Something went wrong while saving the category. Please try again."
      );
    } finally {
      setIsUploading(false);
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingCategory || isDeleting) return;

    setIsDeleting(true);
    try {
      const result = await deleteCategory(deletingCategory._id);
      toast.success(
        result.action === "deactivated"
          ? result.message || "Category has been deactivated."
          : result.message || "Category deleted successfully."
      );
      setDeletingCategory(null);
      await loadCategories();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Failed to delete the category."
      );
    } finally {
      setIsDeleting(false);
    }
  }

  const fieldErrorClass = (field: keyof CategoryFormErrors) =>
    errors[field] ? "border-destructive focus-visible:ring-destructive" : undefined;

  const submitLabel = isUploading
    ? "Uploading image…"
    : isSaving
      ? "Saving…"
      : isEditing
        ? "Update Category"
        : "Add Category";

  return (
    <section className="min-w-0">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold">Categories</h1>
          <p className="mt-2 text-muted-foreground">
            Manage waste categories, pricing per kg, and visibility.
          </p>
        </div>
        <Button
          onClick={openCreateDialog}
          className="shrink-0 bg-emerald-600 text-white hover:bg-emerald-700"
        >
          <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
          Add Category
        </Button>
      </div>

      {/* List area: loading / error / empty / table */}
      {isLoadingList ? (
        <div role="status" aria-label="Loading categories" className="mt-8 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
          <span className="sr-only">Loading categories…</span>
        </div>
      ) : listError ? (
        <Alert variant="destructive" className="mt-8">
          <AlertTitle>Failed to load categories</AlertTitle>
          <AlertDescription>
            {listError}
            <div className="mt-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadCategories()}
              >
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : categories.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed bg-card px-6 py-14 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
            <Recycle className="h-7 w-7" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-lg font-semibold">No categories yet</h2>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
            Add your first waste category with its price per kg and image — it
            will appear here for customers to pick from.
          </p>
          <Button
            onClick={openCreateDialog}
            className="mt-6 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
            Add First Category
          </Button>
        </div>
      ) : (
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <h2 className="text-base font-semibold">All categories</h2>
            <Badge variant="secondary">{categories.length}</Badge>
          </div>
          <div className="overflow-hidden rounded-xl border bg-card">
            <Table className="min-w-[680px]">
              <TableHeader>
                <TableRow>
                  <TableHead>Category</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Price per kg</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {categories.map((category) => (
                  <TableRow key={category._id}>
                    <TableCell>
                      <div className="flex min-w-0 items-center gap-3">
                        {category.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={category.imageUrl}
                            alt=""
                            className="h-11 w-11 shrink-0 rounded-lg border object-cover"
                          />
                        ) : (
                          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
                            <Recycle className="h-5 w-5" aria-hidden="true" />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate font-medium">
                            {category.name}
                          </span>
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[320px]">
                      <span className="block truncate text-muted-foreground">
                        {category.description || "—"}
                      </span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap font-medium">
                      ৳{Number(category.pricePerKg).toFixed(2)}
                      <span className="text-muted-foreground"> /kg</span>
                    </TableCell>
                    <TableCell>
                      {category.isActive ? (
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
                          aria-label={`View ${category.name}`}
                          onClick={() => setViewingCategory(category)}
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Edit ${category.name}`}
                          onClick={() => openEditDialog(category)}
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          aria-label={`Delete ${category.name}`}
                          onClick={() => setDeletingCategory(category)}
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
        </div>
      )}

      {/* Add / Edit Category dialog */}
      <Dialog open={dialogOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isEditing ? "Edit Category" : "Add Category"}</DialogTitle>
            <DialogDescription>
              {isEditing
                ? "Update the category details below. Pick a new image only if you want to replace the current one."
                : "Fill in the category details below. The image will be uploaded to Cloudinary before saving."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {submitError ? (
              <Alert variant="destructive">
                <AlertTitle>Couldn&apos;t save category</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <div className="space-y-2">
              <Label htmlFor="name">Category Name</Label>
              <Input
                id="name"
                name="name"
                type="text"
                autoComplete="off"
                placeholder="e.g. Plastic Waste"
                value={values.name}
                onChange={handleChange}
                disabled={isBusy}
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
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Short description shown to customers"
                value={values.description}
                onChange={handleChange}
                disabled={isBusy}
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

            <div className="space-y-2">
              <Label htmlFor="image">Category Image</Label>
              <Input
                ref={fileInputRef}
                id="image"
                name="image"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                disabled={isBusy}
                aria-invalid={Boolean(errors.image)}
                aria-describedby={errors.image ? "image-error" : "image-hint"}
                className={fieldErrorClass("image")}
              />
              {imagePreview ? (
                <div className="relative overflow-hidden rounded-xl border">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={imagePreview}
                    alt="Category image preview"
                    className="h-40 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={removeImage}
                    disabled={isBusy}
                    aria-label="Remove selected image"
                    className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-background/90 text-foreground shadow transition-colors hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <p id="image-hint" className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  PNG, JPG or WebP, up to 5 MB.
                </p>
              )}
              {imageFile && imagePreview ? (
                <p className="truncate text-xs text-muted-foreground">
                  {imageFile.name} · {formatFileSize(imageFile.size)}
                </p>
              ) : existingImage && imagePreview ? (
                <p className="text-xs text-muted-foreground">Current image</p>
              ) : null}
              {errors.image ? (
                <p id="image-error" className="text-sm text-destructive">
                  {errors.image}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="pricePerKg">Price per kg</Label>
              <Input
                id="pricePerKg"
                name="pricePerKg"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="e.g. 25"
                value={values.pricePerKg}
                onChange={handleChange}
                disabled={isBusy}
                aria-invalid={Boolean(errors.pricePerKg)}
                aria-describedby={errors.pricePerKg ? "price-error" : undefined}
                className={fieldErrorClass("pricePerKg")}
              />
              {errors.pricePerKg ? (
                <p id="price-error" className="text-sm text-destructive">
                  {errors.pricePerKg}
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
                disabled={isBusy}
                aria-label="Category active"
                className="data-[state=checked]:bg-emerald-600"
              />
            </div>

            <DialogFooter className="pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleDialogOpenChange(false)}
                disabled={isBusy}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isBusy}
                className="bg-emerald-600 text-white hover:bg-emerald-700"
              >
                {isBusy ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
                )}
                {submitLabel}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* View Category dialog */}
      <Dialog
        open={Boolean(viewingCategory)}
        onOpenChange={(open) => {
          if (!open) setViewingCategory(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Category Details</DialogTitle>
            <DialogDescription>Details for this waste category.</DialogDescription>
          </DialogHeader>

          {viewingCategory ? (
            <div className="space-y-4">
              {viewingCategory.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={viewingCategory.imageUrl}
                  alt={viewingCategory.name}
                  className="h-52 w-full rounded-xl border object-cover"
                />
              ) : (
                <div className="flex h-52 items-center justify-center rounded-xl border bg-muted/40 text-emerald-700 dark:text-emerald-300">
                  <Recycle className="h-12 w-12" aria-hidden="true" />
                </div>
              )}

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="font-medium text-muted-foreground">Name</dt>
                  <dd className="mt-0.5 font-semibold">{viewingCategory.name}</dd>
                </div>
                <div className="sm:col-span-2">
                  <dt className="font-medium text-muted-foreground">Description</dt>
                  <dd className="mt-0.5">{viewingCategory.description || "—"}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Price per kg</dt>
                  <dd className="mt-0.5 font-semibold">
                    ৳{Number(viewingCategory.pricePerKg).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Status</dt>
                  <dd className="mt-0.5">
                    {viewingCategory.isActive ? (
                      <Badge className="border-transparent bg-emerald-600 text-white hover:bg-emerald-600/90">
                        Active
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Created</dt>
                  <dd className="mt-0.5">{formatDate(viewingCategory.createdAt)}</dd>
                </div>
                <div>
                  <dt className="font-medium text-muted-foreground">Last updated</dt>
                  <dd className="mt-0.5">{formatDate(viewingCategory.updatedAt)}</dd>
                </div>
              </dl>

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setViewingCategory(null)}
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
        open={Boolean(deletingCategory)}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingCategory(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete category?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-semibold text-foreground">
                {deletingCategory?.name}
              </span>
              ? If this category is used by existing collection requests, it will
              be deactivated instead of permanently deleted. This action cannot
              be undone.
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
              className={cn(
                "bg-destructive text-destructive-foreground hover:bg-destructive/90"
              )}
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
