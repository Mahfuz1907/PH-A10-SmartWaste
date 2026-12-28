import Link from "next/link";

export interface SidebarItem {
  href: string;
  label: string;
}

interface SidebarProps {
  title?: string;
  items: SidebarItem[];
}

/** Simple sidebar used by the customer / operator / admin section layouts. */
export function Sidebar({ title = "Dashboard", items }: SidebarProps) {
  return (
    <aside className="w-64 shrink-0 border-r p-4">
      <h2 className="mb-4 font-semibold">{title}</h2>
      <nav className="flex flex-col gap-1 text-sm">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-md px-3 py-2 hover:bg-accent hover:text-accent-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>
    </aside>
  );
}

export default Sidebar;
