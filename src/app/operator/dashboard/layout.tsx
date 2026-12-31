import type { Metadata } from "next";
import type { ReactNode } from "react";

// The operator dashboard page is a Client Component, so its metadata lives
// in this server layout wrapper (renders as
// "Dashboard | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "Dashboard",
};

export default function OperatorDashboardLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
