"use client";

import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Leaf,
  Loader2,
  Mail,
  Phone,
  User,
} from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { signUp, signIn } from "@/lib/auth-client";
import { useRouter } from "next/navigation";

interface RegisterValues {
  name: string;
  email: string;
  password: string;
  phone: string;
}

type RegisterErrors = Partial<Record<keyof RegisterValues, string>>;

type FormStatus =
  | { type: "success"; message: string }
  | { type: "error"; message: string }
  | null;

const INITIAL_VALUES: RegisterValues = {
  name: "",
  email: "",
  password: "",
  phone: "",
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9\s().-]{7,20}$/;

function validateRegister(values: RegisterValues): RegisterErrors {
  const errors: RegisterErrors = {};

  if (!values.name.trim()) {
    errors.name = "Full name is required.";
  } else if (values.name.trim().length < 2) {
    errors.name = "Full name must be at least 2 characters.";
  }

  if (!values.email.trim()) {
    errors.email = "Email address is required.";
  } else if (!EMAIL_PATTERN.test(values.email.trim())) {
    errors.email = "Enter a valid email address.";
  }

  if (!values.password) {
    errors.password = "Password is required.";
  } else if (values.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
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

  return errors;
}

/** Google "G" logo (Lucide has no Google brand icon). */
function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.75-.38-1.54-.38-2.29s.13-1.54.38-2.29V8.62H1.29C.47 10.24 0 12.06 0 12s.47 1.76 1.29 3.38h3.98v3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  );
}

export default function RegisterPage() {
  const router = useRouter();
  const [values, setValues] = useState<RegisterValues>(INITIAL_VALUES);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [formStatus, setFormStatus] = useState<FormStatus>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get("error");
    if (!oauthError) return;

    const description = params.get("error_description");
    setFormStatus({
      type: "error",
      message:
        description ||
        "Google sign-up could not be completed. Please try again.",
    });
  }, []);

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const { name, value } = event.target;
    const field = name as keyof RegisterValues;

    setValues((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    setFormStatus(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;

    const validationErrors = validateRegister(values);
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      setFormStatus({
        type: "error",
        message: "Please fix the highlighted fields and try again.",
      });
      return;
    }

    setFormStatus(null);
    setIsLoading(true);

    try {
      // Better Auth email sign-up. `phone` is an additional field (see
      // src/lib/auth.ts); `role` is server-controlled (input: false, defaults
      // to "customer"), so it is intentionally not sent from the client.
      const { data, error } = await signUp.email({
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        phone: values.phone.trim(),
      });

      if (error) {
        const alreadyExists =
          error.code === "USER_ALREADY_EXISTS" ||
          /already exists/i.test(error.message ?? "");
        setFormStatus({
          type: "error",
          message: alreadyExists
            ? "An account with this email already exists. Try logging in instead."
            : error.message || "Registration failed. Please try again.",
        });
        return;
      }

      setFormStatus({
        type: "success",
        message: "Account created! Redirecting to your dashboard…",
      });
      setValues((prev) => ({ ...prev, password: "" }));

      if (data) {
        router.push("/dashboard");
        router.refresh();
      }
    } catch (submitError) {
      console.error("Sign-up failed:", submitError);
      setFormStatus({
        type: "error",
        message:
          "Something went wrong while creating your account. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    if (isLoading) return;

    setFormStatus(null);
    setIsLoading(true);

    try {
      const { data, error } = await signIn.social({
        provider: "google",
        callbackURL: "/auth/callback",
        newUserCallbackURL: "/dashboard",
        errorCallbackURL: "/register?error=oauth",
      });

      if (error) {
        setFormStatus({
          type: "error",
          message:
            error.message || "Google sign-up failed. Please try again.",
        });
        setIsLoading(false);
        return;
      }

      if (data?.url) {
        setFormStatus({
          type: "success",
          message: "Redirecting to Google sign-in…",
        });
        return;
      }

      setFormStatus({
        type: "success",
        message: "Sign-in successful! Redirecting to your dashboard…",
      });
      router.push("/auth/callback");
      router.refresh();
    } catch (oauthError) {
      console.error("Google sign-up failed:", oauthError);
      setFormStatus({
        type: "error",
        message:
          "Something went wrong while starting Google sign-up. Please try again.",
      });
      setIsLoading(false);
    }
  }

  const fieldErrorClass = (field: keyof RegisterValues) =>
    errors[field]
      ? "border-destructive focus-visible:ring-destructive"
      : undefined;

  return (
    <section className="container flex justify-center px-4 py-10 sm:py-16">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="items-center text-center">
          <span className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <Leaf className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight">
            Create your account
          </h1>
          <CardDescription>
            Join Smart Waste Platform to book pickups and track recycling.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {formStatus ? (
            <Alert
              variant={formStatus.type === "error" ? "destructive" : "default"}
              className={cn(
                "mb-5",
                formStatus.type === "success" &&
                  "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200 [&>svg]:text-emerald-600 dark:[&>svg]:text-emerald-400",
              )}
            >
              {formStatus.type === "error" ? (
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              )}
              <AlertTitle>
                {formStatus.type === "error"
                  ? "Registration failed"
                  : "Success"}
              </AlertTitle>
              <AlertDescription>{formStatus.message}</AlertDescription>
            </Alert>
          ) : null}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  placeholder="Your full name"
                  value={values.name}
                  onChange={handleChange}
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? "name-error" : undefined}
                  className={cn("pl-9", fieldErrorClass("name"))}
                />
              </div>
              {errors.name ? (
                <p id="name-error" className="text-sm text-destructive">
                  {errors.name}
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
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={values.email}
                  onChange={handleChange}
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.email)}
                  aria-describedby={errors.email ? "email-error" : undefined}
                  className={cn("pl-9", fieldErrorClass("email"))}
                />
              </div>
              {errors.email ? (
                <p id="email-error" className="text-sm text-destructive">
                  {errors.email}
                </p>
              ) : null}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="At least 8 characters"
                  value={values.password}
                  onChange={handleChange}
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.password)}
                  aria-describedby={
                    errors.password ? "password-error" : "password-hint"
                  }
                  className={cn("pr-10", fieldErrorClass("password"))}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={isLoading}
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
              {errors.password ? (
                <p id="password-error" className="text-sm text-destructive">
                  {errors.password}
                </p>
              ) : (
                <p id="password-hint" className="text-xs text-muted-foreground">
                  Use at least 8 characters.
                </p>
              )}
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
                  value={values.phone}
                  onChange={handleChange}
                  disabled={isLoading}
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby={errors.phone ? "phone-error" : undefined}
                  className={cn("pl-9", fieldErrorClass("phone"))}
                />
              </div>
              {errors.phone ? (
                <p id="phone-error" className="text-sm text-destructive">
                  {errors.phone}
                </p>
              ) : null}
            </div>

            <Button
              type="submit"
              disabled={isLoading}
              className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {isLoading ? (
                <>
                  <Loader2
                    className="mr-2 h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                  Creating account…
                </>
              ) : (
                "Create Account"
              )}
            </Button>
          </form>

          <div className="relative my-5" aria-hidden="true">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">
                Or continue with
              </span>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full gap-2"
          >
            <GoogleIcon className="h-4 w-4" />
            Continue with Google
          </Button>

          <p className="mt-5 text-center text-sm text-muted-foreground">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
            >
              Login
            </Link>
          </p>
        </CardContent>
      </Card>
    </section>
  );
}
