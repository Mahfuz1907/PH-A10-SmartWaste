import type { Metadata } from "next";

export const metadata: Metadata = {
  // Absolute title: this page shares the admin layout's segment, so the
  // admin template does not apply to it (the root template would otherwise).
  title: { absolute: "Dashboard | Admin — Smart Waste" },
};

export default function AdminPage() {
  return (
    <section>
      <h1 className="text-3xl font-bold">Admin Dashboard</h1>
      <p className="mt-4 text-muted-foreground">
        Placeholder admin dashboard. Will load from GET /api/admin/analytics/overview.
      </p>
    </section>
  );
}
