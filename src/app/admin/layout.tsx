import type { Metadata } from "next";
import type { ReactNode } from "react";

import { Sidebar } from "@/components/layout/Sidebar";

export const metadata: Metadata = {
  title: {
    default: "Dashboard",
    template: "%s | Admin — Smart Waste",
  },
};

const items = [
  { href: "/admin/dashboard", label: "Overview" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/operators", label: "Operators" },
  { href: "/admin/areas", label: "Areas" },
  { href: "/admin/requests", label: "Requests" },
  { href: "/admin/profile", label: "Profile" },
];

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <div className="container flex gap-6 py-6">
      <Sidebar title="Admin" items={items} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
