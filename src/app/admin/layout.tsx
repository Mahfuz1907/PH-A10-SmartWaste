import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";

const items = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/dashboard", label: "Overview" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/operators", label: "Operators" },
  { href: "/admin/areas", label: "Areas" },
  { href: "/admin/requests", label: "Requests" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container flex gap-6 py-6">
      <Sidebar title="Admin" items={items} />
      <div className="flex-1">{children}</div>
    </div>
  );
}
