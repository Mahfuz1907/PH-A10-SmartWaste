import type { Metadata } from "next";
import type { ReactNode } from "react";

// The register page itself is a Client Component, so its metadata lives in this
// server layout wrapper. With the root title template this renders as:
// "Register | Smart Waste Collection & Recycling Platform"
export const metadata: Metadata = {
  title: "Register",
  description:
    "Create a Smart Waste Platform account to book waste pickups and track recycling.",
};

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
