"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CreditCard, Eye } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/lib/auth-client";
import {
  getCustomerPayments,
  type CustomerPayment,
} from "@/lib/actions/customer";
import { cn } from "@/lib/utils";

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

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .split(/[_-\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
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

export default function DashboardPaymentsPage() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const userId = session?.user?.id;

  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewingPayment, setViewingPayment] = useState<CustomerPayment | null>(null);
  const [paymentNotice, setPaymentNotice] = useState<string | null>(null);

  // Gateway return notice (?payment=success|failed|cancelled).
  useEffect(() => {
    const outcome = new URLSearchParams(window.location.search).get("payment");
    if (outcome === "success") {
      setPaymentNotice("Payment successful — thank you! Your payment is being confirmed.");
    } else if (outcome === "failed") {
      setPaymentNotice("Payment failed. Please retry from the request details page.");
    } else if (outcome === "cancelled") {
      setPaymentNotice("Payment was cancelled. You can retry anytime from the request details.");
    }
  }, []);

  useEffect(() => {
    if (!isPending && !session?.user) {
      router.replace("/login");
    }
  }, [isPending, session, router]);

  const loadPayments = useCallback(async () => {
    if (!userId) return;
    setIsLoading(true);
    setError(null);
    try {
      const data = await getCustomerPayments(userId);
      setPayments(data);
    } catch (fetchError) {
      setError(
        fetchError instanceof Error ? fetchError.message : "Failed to load payments."
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (userId) void loadPayments();
  }, [loadPayments, userId]);

  if (isPending || isLoading) {
    return (
      <section aria-label="Loading payments">
        <div className="h-9 w-48 animate-pulse rounded-md bg-muted" aria-hidden="true" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((index) => (
            <div
              key={index}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-muted"
            />
          ))}
        </div>
        <span className="sr-only">Loading payments…</span>
      </section>
    );
  }

  if (!session?.user) return null;

  return (
    <section className="min-w-0">
      <h1 className="text-3xl font-bold">Payments</h1>
      <p className="mt-2 text-muted-foreground">
        Your collection payment history and transaction details.
      </p>

      {paymentNotice ? (
        <Alert
          className={cn(
            "mt-6",
            paymentNotice.startsWith("Payment successful") &&
              "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-200"
          )}
          variant={paymentNotice.startsWith("Payment successful") ? "default" : "destructive"}
        >
          <AlertTitle>
            {paymentNotice.startsWith("Payment failed") ? "Payment failed" : "Payment update"}
          </AlertTitle>
          <AlertDescription>{paymentNotice}</AlertDescription>
        </Alert>
      ) : null}

      {error ? (
        <Alert variant="destructive" className="mt-6">
          <AlertTitle>Failed to load payments</AlertTitle>
          <AlertDescription>
            {error}
            <div className="mt-3">
              <Button type="button" variant="outline" size="sm" onClick={() => void loadPayments()}>
                Retry
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : payments.length === 0 ? (
        <Card className="mt-8 border-dashed shadow-none">
          <CardContent className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600/10 text-emerald-700 dark:text-emerald-300">
              <CreditCard className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold">No payments yet</h2>
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">
              Payment history will appear here once a collection fee is paid.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="mt-8 overflow-hidden rounded-xl border bg-card">
          <Table className="min-w-[760px]">
            <TableHeader>
              <TableRow>
                <TableHead>Request #</TableHead>
                <TableHead>Transaction ID</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment._id}>
                  <TableCell className="font-mono text-sm font-medium">
                    {payment.requestNumber || "—"}
                  </TableCell>
                  <TableCell className="max-w-[180px] truncate font-mono text-sm">
                    {payment.transactionId || "—"}
                  </TableCell>
                  <TableCell className="whitespace-nowrap font-medium">
                    {payment.currency || "BDT"} {Number(payment.amount).toFixed(2)}
                  </TableCell>
                  <TableCell>{formatLabel(payment.paymentMethod)}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {formatDate(payment.paymentDate)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant="secondary"
                      className={cn("capitalize", paymentBadgeClass(payment.paymentStatus))}
                    >
                      {formatLabel(payment.paymentStatus)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`View payment ${payment.transactionId ?? payment._id}`}
                        onClick={() => setViewingPayment(payment)}
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Payment details dialog */}
      <Dialog
        open={Boolean(viewingPayment)}
        onOpenChange={(open) => {
          if (!open) setViewingPayment(null);
        }}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Payment Details</DialogTitle>
            <DialogDescription>Transaction details for this payment.</DialogDescription>
          </DialogHeader>

          {viewingPayment ? (
            <div className="space-y-4">
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">Request Number</dt>
                  <dd className="mt-0.5 font-mono font-semibold">
                    {viewingPayment.requestNumber || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Transaction ID</dt>
                  <dd className="mt-0.5 break-all font-mono font-semibold">
                    {viewingPayment.transactionId || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Amount</dt>
                  <dd className="mt-0.5 font-semibold">
                    {viewingPayment.currency || "BDT"} {Number(viewingPayment.amount).toFixed(2)}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Method</dt>
                  <dd className="mt-0.5">{formatLabel(viewingPayment.paymentMethod)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Date</dt>
                  <dd className="mt-0.5">{formatDate(viewingPayment.paymentDate)}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="mt-0.5">
                    <Badge
                      variant="secondary"
                      className={cn("capitalize", paymentBadgeClass(viewingPayment.paymentStatus))}
                    >
                      {formatLabel(viewingPayment.paymentStatus)}
                    </Badge>
                  </dd>
                </div>
              </dl>

              <div>
                <h3 className="text-sm font-semibold">Gateway Details</h3>
                {viewingPayment.details ? (
                  <pre className="mt-2 max-h-56 overflow-auto rounded-xl border bg-muted/50 p-3 text-xs leading-relaxed">
                    {JSON.stringify(viewingPayment.details, null, 2)}
                  </pre>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">
                    No additional gateway details recorded for this transaction.
                  </p>
                )}
              </div>

              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setViewingPayment(null)}>
                  Close
                </Button>
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}
