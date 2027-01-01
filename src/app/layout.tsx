import type { Metadata } from "next";
import type { ReactNode } from "react";

import { AuthTokenSync } from "@/components/auth/AuthTokenSync";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { ChatWidget } from "@/components/chat/ChatWidget";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Smart Waste Collection & Recycling Platform",
    template: "%s | Smart Waste Collection & Recycling Platform",
  },
  description: "Book waste pickups, track recycling, and pay online.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">
        <AuthTokenSync />
        <Navbar />
        <main className="grow">{children}</main>
        <Footer />
        <ChatWidget />
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
