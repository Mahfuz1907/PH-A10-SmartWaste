import type { Metadata } from "next";
import type { ReactNode } from "react";

// The payments page is a Client Component, so its metadata lives in this
// server layout wrapper (renders as
// "Payment History | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "Payment History",
};

export default function CustomerPaymentsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
