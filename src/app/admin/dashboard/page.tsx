import type { Metadata } from "next";

export const metadata: Metadata = { title: "Overview" };

export default function AdminDashboardPage() {
  return (
    <section>
      <h1 className="text-3xl font-bold">Admin Overview</h1>
      <p className="mt-4 text-muted-foreground">Placeholder admin overview / analytics page.</p>
    </section>
  );
}
