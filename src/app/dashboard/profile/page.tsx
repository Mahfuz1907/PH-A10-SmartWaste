"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, Mail, Phone, User } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/lib/auth-client";
import {
  getCustomerProfile,
  updateCustomerProfile,
  type CustomerProfile,
} from "@/lib/actions/customer";
import { cn } from "@/lib/utils";

const PHONE_PATTERN = /^\+?[0-9\s().-]{7,20}$/;

function formatDate(value?: string): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

export default function ProfilePage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [profile, setProfile] = useState<CustomerProfile | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const loadProfile = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setLoadError(null);
    try {
      const data = await getCustomerProfile(userId);
      setProfile(data);
      setFullName(data.fullName || data.name || "");
      setEmail(data.email || "");
      setPhone(data.phone || "");
    } catch (fetchError) {
      setLoadError(
        fetchError instanceof Error ? fetchError.message : "Failed to load your profile."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadProfile();
  }, [loadProfile, userId]);

  function validate(): boolean {
    const nextErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      nextErrors.fullName = "Full name is required.";
    } else if (fullName.trim().length < 2) {
      nextErrors.fullName = "Full name must be at least 2 characters.";
    }

    const phoneDigits = phone.replace(/\D/g, "");
    if (!phone.trim()) {
      nextErrors.phone = "Phone number is required.";
    } else if (!PHONE_PATTERN.test(phone.trim()) || phoneDigits.length < 7 || phoneDigits.length > 15) {
      nextErrors.phone = "Enter a valid phone number.";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || isSaving) return;
    if (!validate()) {
      setSaveSuccess(false);
      return;
    }

    setSubmitError(null);
    setSaveSuccess(false);
    setIsSaving(true);

    try {
      const updated = await updateCustomerProfile(userId, {
        fullName: fullName.trim(),
        phone: phone.trim(),
      });
      setProfile(updated);
      setFullName(updated.fullName || updated.name);
      setPhone(updated.phone || "");
      setSaveSuccess(true);
      toast.success("Profile updated successfully");
    } catch (saveError) {
      console.error("Profile update failed:", saveError);
      setSubmitError(
        saveError instanceof Error
          ? saveError.message
          : "Something went wrong while saving your profile. Please try again."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading your profile">
        <div className="h-9 w-48 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 h-80 max-w-2xl animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading your profile…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0 max-w-2xl">
      <h1 className="text-3xl font-bold">Profile</h1>
      <p className="mt-2 text-muted-foreground">
        View and update your account information.
      </p>

      {loadError ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load your profile</AlertTitle>
          <AlertDescription>
            {loadError}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadProfile()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : (
        <Card className="mt-6 shadow-sm">
          <CardHeader>
            <div className="flex flex-wrap items-center gap-3">
              <span
                aria-hidden="true"
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-emerald-600/10 text-emerald-700 dark:text-emerald-300"
              >
                <User className="h-6 w-6" />
              </span>
              <div className="min-w-0 flex-1">
                <CardTitle className="truncate">{profile?.fullName || fullName || "—"}</CardTitle>
                <p className="truncate text-sm text-muted-foreground">{email}</p>
              </div>
              {profile?.mustChangePassword ? (
                <Badge variant="outline" className="border-amber-500/50 text-amber-700 dark:text-amber-300">
                  Temporary password
                </Badge>
              ) : null}
            </div>
          </CardHeader>

          <CardContent>
            {saveSuccess ? (
              <Alert className="mb-5 border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 [&>svg]:text-emerald-600 dark:[&>svg]:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <AlertTitle>Profile updated</AlertTitle>
                <AlertDescription>Your profile has been saved successfully.</AlertDescription>
              </Alert>
            ) : null}
            {submitError ? (
              <Alert variant="destructive" className="mb-5">
                <AlertTitle>Couldn&apos;t save your profile</AlertTitle>
                <AlertDescription>{submitError}</AlertDescription>
              </Alert>
            ) : null}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name</Label>
                <Input
                  id="fullName"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={fullName}
                  onChange={(event) => {
                    setFullName(event.target.value);
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.fullName;
                      return next;
                    });
                    setSaveSuccess(false);
                  }}
                  disabled={isSaving}
                  aria-invalid={Boolean(fieldErrors.fullName)}
                  aria-describedby={fieldErrors.fullName ? "fullName-error" : undefined}
                  className={cn(
                    fieldErrors.fullName &&
                      "border-destructive focus-visible:ring-destructive"
                  )}
                />
                {fieldErrors.fullName ? (
                  <p id="fullName-error" className="text-sm text-destructive">
                    {fieldErrors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email Address</Label>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    value={email}
                    readOnly
                    disabled
                    aria-describedby="email-hint"
                    className="cursor-not-allowed pl-9 opacity-70"
                  />
                </div>
                <p id="email-hint" className="text-xs text-muted-foreground">
                  Your email address cannot be changed.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="phone">Phone Number</Label>
                <div className="relative">
                  <Phone
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="+880 1XXXXXXXXX"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      setFieldErrors((prev) => {
                        const next = { ...prev };
                        delete next.phone;
                        return next;
                      });
                      setSaveSuccess(false);
                    }}
                    disabled={isSaving}
                    aria-invalid={Boolean(fieldErrors.phone)}
                    aria-describedby={fieldErrors.phone ? "phone-error" : undefined}
                    className={cn(
                      "pl-9",
                      fieldErrors.phone &&
                        "border-destructive focus-visible:ring-destructive"
                    )}
                  />
                </div>
                {fieldErrors.phone ? (
                  <p id="phone-error" className="text-sm text-destructive">
                    {fieldErrors.phone}
                  </p>
                ) : null}
              </div>

              <dl className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Role</dt>
                  <dd className="mt-0.5 font-medium capitalize">{profile?.role || "customer"}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Member since</dt>
                  <dd className="mt-0.5 font-medium">{formatDate(profile?.createdAt)}</dd>
                </div>
              </dl>

              <div className="flex justify-end pt-2">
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
                  ) : (
                    "Save Changes"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </section>
  );
}
