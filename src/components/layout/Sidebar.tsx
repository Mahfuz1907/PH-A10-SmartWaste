"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";

export interface SidebarItem {
  href: string;
  label: string;
}

interface SidebarProps {
  title?: string;
  items: SidebarItem[];
  /** Hrefs that should only highlight on exact pathname match (e.g. section roots like /dashboard). */
  exactHrefs?: string[];
}

/** Simple sidebar used by the customer / operator / admin section layouts. */
export function Sidebar({ title = "Dashboard", items, exactHrefs }: SidebarProps) {
  const pathname = usePathname() ?? "";

  function isActiveItem(href: string): boolean {
    // Exact match only for the section root (e.g. /admin, or /dashboard when
    // passed via exactHrefs); nested routes also match their children
    // (e.g. /dashboard/requests/* highlights "My Requests").
    if (exactHrefs?.includes(href)) return pathname === href;
    if (href === "/admin") return pathname === href;
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <aside className="w-64 shrink-0 border-r p-4">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <nav className="flex flex-col gap-1 text-sm">
        {items.map((item) => {
          const isActive = isActiveItem(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 transition-colors hover:bg-accent hover:text-accent-foreground",
                isActive &&
                  "bg-emerald-600/10 font-semibold text-emerald-800 hover:bg-emerald-600/15 hover:text-emerald-800 dark:text-emerald-300 dark:hover:text-emerald-300"
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

export default Sidebar;
