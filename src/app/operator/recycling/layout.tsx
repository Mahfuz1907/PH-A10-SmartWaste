import type { Metadata } from "next";
import type { ReactNode } from "react";

// The recycling page is a Client Component, so its metadata lives in this
// server layout wrapper. With the operator title template in
// src/app/operator/layout.tsx this renders as:
// "Recycling | Smart Waste Collection & Recycling Platform"
export const metadata: Metadata = {
  title: "Recycling",
};

export default function OperatorRecyclingLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
