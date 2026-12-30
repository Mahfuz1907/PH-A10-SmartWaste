import type { Metadata } from "next";
import type { ReactNode } from "react";

// The areas page itself is a Client Component, so its metadata lives in this
// server layout wrapper. With the admin title template in
// src/app/admin/layout.tsx this renders as:
// "Collection Areas | Admin — Smart Waste"
export const metadata: Metadata = {
  title: "Collection Areas",
};

export default function AdminAreasLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
