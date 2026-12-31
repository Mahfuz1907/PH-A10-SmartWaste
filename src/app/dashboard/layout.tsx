import type { Metadata } from "next";
import type { ReactNode } from "react";

import { DashboardTitleBar } from "@/components/layout/DashboardTitleBar";
import { Sidebar } from "@/components/layout/Sidebar";

export const metadata: Metadata = {
  title: {
    default: "Overview",
    template: "%s | Smart Waste Collection & Recycling Platform",
  },
};

const items = [
  { href: "/dashboard", label: "Overview" },
  { href: "/dashboard/request-pickup", label: "Request Pickup" },
  { href: "/dashboard/requests", label: "My Requests" },
  { href: "/dashboard/payments", label: "Payments" },
  { href: "/dashboard/profile", label: "Profile" },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container flex gap-6 py-6">
      <Sidebar title="Customer Dashboard" items={items} exactHrefs={["/dashboard"]} />
      <div className="min-w-0 flex-1">
        <DashboardTitleBar />
        {children}
      </div>
    </div>
  );
}
