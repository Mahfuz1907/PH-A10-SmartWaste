import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";

export const metadata: Metadata = {
  title: {
    default: "Operator Dashboard",
    template: "%s | Smart Waste Collection & Recycling Platform",
  },
};

const items = [
  { href: "/operator", label: "Dashboard" },
  { href: "/operator/dashboard", label: "Overview" },
  { href: "/operator/requests", label: "Assigned Requests" },
  { href: "/operator/recycling", label: "Recycling" },
  { href: "/operator/profile", label: "Profile" },
];

export default function OperatorLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container flex gap-6 py-6">
      <Sidebar title="Operator" items={items} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
