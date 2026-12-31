import type { Metadata } from "next";
import type { ReactNode } from "react";

// The request details page is a Client Component, so its metadata lives in
// this server layout wrapper. Absolute title because the parent requests
// segment defines its own title, which would otherwise shadow the template.
export const metadata: Metadata = {
  title: { absolute: "Request Details | Smart Waste Collection & Recycling Platform" },
};

export default function CustomerRequestDetailsLayout({
  children,
}: {
  children: ReactNode;
}) {
  return <>{children}</>;
}
