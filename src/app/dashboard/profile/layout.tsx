import type { Metadata } from "next";
import type { ReactNode } from "react";

// The profile page is a Client Component, so its metadata lives in this
// server layout wrapper (renders as
// "Profile | Smart Waste Collection & Recycling Platform").
export const metadata: Metadata = {
  title: "Profile",
};

export default function CustomerProfileLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
