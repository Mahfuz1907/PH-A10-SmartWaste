import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";

const items = [
  { href: "/operator", label: "Dashboard" },
  { href: "/operator/dashboard", label: "Overview" },
  { href: "/operator/requests", label: "Assigned Requests" },
  { href: "/operator/recycling", label: "Recycling" },
];

export default function OperatorLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container flex gap-6 py-6">
      <Sidebar title="Operator" items={items} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
