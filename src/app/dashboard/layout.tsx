import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";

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
      <Sidebar title="Customer Dashboard" items={items} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
