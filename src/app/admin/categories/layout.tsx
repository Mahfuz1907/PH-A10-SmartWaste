import type { Metadata } from "next";
import type { ReactNode } from "react";

// The categories page itself is a Client Component, so its metadata lives in
// this server layout wrapper. With the admin title template in
// src/app/admin/layout.tsx this renders as: "Categories | Admin — Smart Waste"
export const metadata: Metadata = {
  title: "Categories",
};

export default function AdminCategoriesLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
