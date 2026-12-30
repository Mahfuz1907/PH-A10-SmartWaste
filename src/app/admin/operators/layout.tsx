import type { Metadata } from "next";
import type { ReactNode } from "react";

// The operators page itself is a Client Component, so its metadata lives in
// this server layout wrapper. With the admin title template in
// src/app/admin/layout.tsx this renders as: "Operators | Admin — Smart Waste"
export const metadata: Metadata = {
  title: "Operators",
};

export default function AdminOperatorsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
