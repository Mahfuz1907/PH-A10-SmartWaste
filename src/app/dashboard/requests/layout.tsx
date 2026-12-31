import type { Metadata } from "next";
import type { ReactNode } from "react";

// The requests list page is a Client Component, so its metadata lives in
// this server layout wrapper (renders as
// "My Collection Requests | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "My Collection Requests",
};

export default function CustomerRequestsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
