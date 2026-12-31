import type { Metadata } from "next";
import type { ReactNode } from "react";

// The dashboard page itself is a Client Component, so its metadata lives in
// this server layout wrapper. With the admin title template in
// src/app/admin/layout.tsx this renders as: "Overview | Admin — Smart Waste"
export const metadata: Metadata = {
  title: "Overview",
};

export default function AdminDashboardLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
