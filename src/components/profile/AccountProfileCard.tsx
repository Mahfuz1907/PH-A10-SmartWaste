"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  authClient,
  getDashboardPath,
  useSession,
  type UserRole,
} from "@/lib/auth-client";
import { cn } from "@/lib/utils";

const PHONE_PATTERN = /^\+?[0-9\s().-]{7,20}$/;

function formatDate(value?: string | Date | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
}

interface AccountProfileCardProps {
  expectedRole: Exclude<UserRole, "customer">;
  heading: string;
  description: string;
}

export function AccountProfileCard({
  expectedRole,
  heading,
  description,
}: AccountProfileCardProps) {
  const router = useRouter();
  const { data: session, isPending, refetch } = useSession();

  const sessionUser = session?.user;
  const userRole = (sessionUser?.role ?? "customer").toLowerCase();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (isPending) return;
    if (!sessionUser) {
      router.replace("/login");
      return;
    }
    if (userRole !== expectedRole) {
      router.replace("/access-denied");
    }
  }, [isPending, sessionUser, userRole, expectedRole, router]);

  useEffect(() => {
    if (!sessionUser) return;
    setFullName(sessionUser.name || "");
    setPhone(sessionUser.phone || "");
  }, [sessionUser]);

  function validate(): boolean {
    const nextErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      nextErrors.fullName = "Full name is required.";
    } else if (fullName.trim().length < 2) {
      nextErrors.fullName = "Full name must be at least 2 characters.";
    }

    if (phone.trim()) {
      const digits = phone.replace(/\D/g, "");
      if (!PHONE_PATTERN.test(phone.trim()) || digits.length < 7 || digits.length > 15) {
        nextErrors.phone = "Enter a valid phone number.";
      }
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!sessionUser || isSaving) return;

    if (!validate()) {
      setSaveSuccess(false);
      return;
    }

    setSubmitError(null);
    setSaveSuccess(false);
    setIsSaving(true);

    try {
      const { error } = await authClient.updateUser({
        name: fullName.trim(),
        phone: phone.trim(),
      });

      if (error) {
        setSubmitError(error.message || "Failed to update your profile.");
        return;
      }

      await refetch();
      setSaveSuccess(true);
      toast.success("Profile updated successfully");
    } catch (updateError) {
      console.error("Profile update failed:", updateError);
      setSubmitError(
        updateError instanceof Error
          ? updateError.message
          : "Something went wrong while saving your profile."
      );
    } finally {
      setIsSaving(false);
    }
  }

  if (isPending) {
    return (
      <section aria-label="Loading profile">
        <div className="h-9 w-48 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 h-80 max-w-2xl animate-pulse rounded-xl bg-muted" aria-hidden="true" />
        <span className="sr-only">Loading profile…</span>
      </section>
    );
  }

  if (!sessionUser || userRole !== expectedRole) return null;

  const isActive = sessionUser.isActive !== false;
  const dashboardHref = getDashboardPath(expectedRole);

  return (
    <section className="min-w-0 max-w-2xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">{heading}</h1>
          <p className="mt-2 text-muted-foreground">{description}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={dashboardHref}>
            <ArrowLeft className="mr-2 h-4 w-4" aria-hidden="true" />
            Back to Dashboard
          </Link>
        </Button>
      </div>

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
              <CardTitle className="truncate">
                {sessionUser.name || fullName || "Account"}
              </CardTitle>
              <p className="truncate text-sm text-muted-foreground">
                {sessionUser.email}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge className="gap-1 border-transparent bg-emerald-600 capitalize text-white hover:bg-emerald-600/90">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {expectedRole}
              </Badge>
              <Badge variant={isActive ? "outline" : "destructive"}>
                {isActive ? "Active" : "Inactive"}
              </Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {saveSuccess ? (
            <Alert className="mb-5 border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 [&>svg]:text-emerald-600 dark:[&>svg]:text-emerald-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <AlertTitle>Profile updated</AlertTitle>
              <AlertDescription>
                Your account details have been saved.
              </AlertDescription>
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
              <Label htmlFor="profile-fullName">Full Name</Label>
              <Input
                id="profile-fullName"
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
                aria-describedby={
                  fieldErrors.fullName ? "profile-fullName-error" : undefined
                }
                className={cn(
                  fieldErrors.fullName &&
                    "border-destructive focus-visible:ring-destructive"
                )}
              />
              {fieldErrors.fullName ? (
                <p
                  id="profile-fullName-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.fullName}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-email">Email Address</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="profile-email"
                  name="email"
                  type="email"
                  value={sessionUser.email || ""}
                  readOnly
                  disabled
                  aria-describedby="profile-email-hint"
                  className="cursor-not-allowed pl-9 opacity-70"
                />
              </div>
              <p
                id="profile-email-hint"
                className="text-xs text-muted-foreground"
              >
                Your email address cannot be changed.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-phone">Phone Number</Label>
              <div className="relative">
                <Phone
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="profile-phone"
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
                  aria-describedby={
                    fieldErrors.phone ? "profile-phone-error" : undefined
                  }
                  className={cn(
                    "pl-9",
                    fieldErrors.phone &&
                      "border-destructive focus-visible:ring-destructive"
                  )}
                />
              </div>
              {fieldErrors.phone ? (
                <p
                  id="profile-phone-error"
                  className="text-sm text-destructive"
                >
                  {fieldErrors.phone}
                </p>
              ) : null}
            </div>

            <dl className="grid gap-3 border-t pt-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Role</dt>
                <dd className="mt-0.5 font-medium capitalize">{expectedRole}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Member since</dt>
                <dd className="mt-0.5 font-medium">
                  {formatDate(sessionUser.createdAt)}
                </dd>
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
                    <Loader2
                      className="mr-2 h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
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
    </section>
  );
}

export default AccountProfileCard;
