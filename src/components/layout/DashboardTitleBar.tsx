"use client";

import { usePathname } from "next/navigation";

/** Map a customer dashboard pathname to its display title. */
export function getDashboardRouteTitle(pathname: string): string {
  if (pathname.startsWith("/dashboard/request-pickup")) {
    return "Request Waste Collection";
  }
  if (pathname.startsWith("/dashboard/requests/")) {
    return "Request Details";
  }
  if (pathname === "/dashboard/requests") {
    return "My Collection Requests";
  }
  if (pathname.startsWith("/dashboard/payments")) {
    return "Payment History";
  }
  if (pathname.startsWith("/dashboard/profile")) {
    return "Profile";
  }
  return "Overview";
}

/**
 * Dynamic title bar for the customer dashboard: shows the current section
 * title (derived from the pathname). Browser tab titles are handled by the
 * per-route metadata/layouts in src/app/dashboard/*.
 */
export function DashboardTitleBar() {
  const pathname = usePathname() ?? "/dashboard";
  const title = getDashboardRouteTitle(pathname);

  return (
    <div className="mb-6 flex items-center justify-between border-b pb-4">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
    </div>
  );
}

export default DashboardTitleBar;
