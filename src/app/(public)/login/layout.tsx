import type { Metadata } from "next";
import type { ReactNode } from "react";

// The login page itself is a Client Component, so its metadata lives in this
// server layout wrapper. With the root title template this renders as:
// "Login | Smart Waste Collection & Recycling Platform"
export const metadata: Metadata = {
  title: "Login",
  description:
    "Login to your Smart Waste Platform account to book waste pickups and track recycling.",
};

export default function LoginLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
