import type { Metadata } from "next";
import type { ReactNode } from "react";

// The request-pickup page is a Client Component, so its metadata lives in
// this server layout wrapper (renders as
// "Request Waste Collection | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "Request Waste Collection",
};

export default function RequestPickupLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
