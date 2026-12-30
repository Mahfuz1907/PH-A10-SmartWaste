import type { Metadata } from "next";
import type { ReactNode } from "react";

// The requests page itself is a Client Component, so its metadata lives in
// this server layout wrapper. With the admin title template in
// src/app/admin/layout.tsx this renders as:
// "Collection Requests | Admin — Smart Waste"
export const metadata: Metadata = {
  title: "Collection Requests",
};

export default function AdminRequestsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
