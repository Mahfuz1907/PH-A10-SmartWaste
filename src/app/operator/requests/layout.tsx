import type { Metadata } from "next";
import type { ReactNode } from "react";

// The assigned-requests page is a Client Component, so its metadata lives in
// this server layout wrapper (renders as
// "My Assigned Requests | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "My Assigned Requests",
};

export default function OperatorRequestsLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
