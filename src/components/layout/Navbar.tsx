"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BellRing,
  ChevronDown,
  Home,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Recycle,
  Truck,
  User,
  type LucideIcon,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  clearToken,
  getDashboardPath,
  getProfilePath,
  signOut,
  useSession,
  type SessionUser,
  type UserRole,
} from "@/lib/auth-client";
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type AppNotification,
} from "@/lib/actions/notification";
import { cn } from "@/lib/utils";

interface NavLink {
  href: string;
  label: string;
  icon: LucideIcon;
}

/** Center navigation (desktop) / drawer navigation (mobile). `/` has no `#about` section yet — keep the hash link, it is harmless if absent. */
const NAV_LINKS: NavLink[] = [
  { href: "/", label: "Home", icon: Home },
  { href: "/#about", label: "About Us", icon: Info },
  { href: "/services", label: "Services", icon: Truck },
  { href: "/waste-categories", label: "Categories", icon: Recycle },
];

export interface NavbarProps {
  /**
   * Controlled user override (e.g. from a server layout / tests).
   * When `undefined`, the navbar reads the session via Better Auth's `useSession()`.
   */
  user?: SessionUser | null;
  /** Controlled sign-out handler. Defaults to the auth client's `signOut`. */
  onSignOut?: () => void | Promise<void>;
}

function getDisplayName(user: SessionUser): string {
  if (user.name?.trim()) return user.name.trim();
  if (user.email?.trim()) return user.email.split("@")[0];
  return "My Account";
}

function getInitials(user: SessionUser): string {
  const source = getDisplayName(user);
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const initials = parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
  return initials || "A";
}

function formatRole(role?: string): string {
  if (!role) return "Customer";
  return role.charAt(0).toUpperCase() + role.slice(1).toLowerCase();
}

/** Normalize a Better Auth session role to our app roles (defaults to customer). */
function normalizeRole(role?: string | null): UserRole {
  const normalized = role?.toLowerCase();
  if (normalized === "admin" || normalized === "operator") return normalized;
  return "customer";
}

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      className="flex min-w-0 items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      aria-label="Smart Waste Platform — home"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
        <Recycle className="h-5 w-5" aria-hidden="true" />
      </span>
      <span className="truncate text-base font-bold leading-tight tracking-tight sm:text-lg">
        Smart Waste
        <span className="hidden text-emerald-700 dark:text-emerald-400 min-[420px]:inline">
          {" "}
          Platform
        </span>
      </span>
    </Link>
  );
}

function UserAvatar({
  user,
  className,
}: {
  user: SessionUser;
  className?: string;
}) {
  const avatarSrc = user.avatarUrl || user.image;

  return (
    <Avatar className={cn("h-9 w-9", className)} aria-hidden="true">
      {avatarSrc ? <AvatarImage src={avatarSrc} alt="" /> : null}
      <AvatarFallback>{getInitials(user)}</AvatarFallback>
    </Avatar>
  );
}

function formatNotificationDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/** Bell with unread badge + dropdown of the signed-in user's notifications. */
function NotificationBell({ userRole }: { userRole?: string }) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [open, setOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const loadNotifications = useCallback(async () => {
    try {
      const data = await getNotifications();
      setNotifications(data);
    } catch {
      // Keep the last known list on transient failures.
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
    const interval = setInterval(() => {
      void loadNotifications();
    }, 30000);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  async function handleNotificationClick(notification: AppNotification) {
    setNotifications((prev) =>
      prev.map((n) => (n._id === notification._id ? { ...n, isRead: true } : n))
    );
    void markNotificationRead(notification._id).catch(() => {});

    const requestId =
      notification.request && typeof notification.request === "object"
        ? notification.request._id
        : notification.request;
    setOpen(false);
    if (requestId) {
      const role = (userRole || "").toLowerCase();
      router.push(
        role === "operator"
          ? `/operator/requests/${requestId}`
          : role === "admin"
            ? "/admin/requests"
            : `/dashboard/requests/${requestId}`
      );
    }
  }

  async function handleMarkAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await markAllNotificationsRead();
    } catch {
      void loadNotifications();
    }
  }

  return (
    <DropdownMenu
      open={open}
      onOpenChange={(nextOpen) => {
        setOpen(nextOpen);
        if (nextOpen) {
          setIsLoading(true);
          void loadNotifications().finally(() => setIsLoading(false));
        }
      }}
    >
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="relative"
          aria-label={
            unreadCount > 0
              ? `Notifications, ${unreadCount} unread`
              : "Notifications"
          }
        >
          <Bell className="h-5 w-5" aria-hidden="true" />
          {unreadCount > 0 ? (
            <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1 text-[11px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 max-w-[90vw] p-0">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <span className="text-sm font-semibold">Notifications</span>
          {unreadCount > 0 ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-auto px-2 py-1 text-xs"
              onClick={() => void handleMarkAllRead()}
            >
              Mark all read
            </Button>
          ) : null}
        </div>

        {isLoading ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            Loading notifications…
          </p>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-8 text-center">
            <BellRing className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
            <p className="mt-3 text-sm font-medium">No notifications yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Updates about your requests will appear here.
            </p>
          </div>
        ) : (
          <div className="max-h-80 overflow-y-auto">
            {notifications.map((notification) => (
              <DropdownMenuItem
                key={notification._id}
                className="cursor-pointer items-start gap-2.5 px-4 py-3"
                onSelect={(event) => {
                  event.preventDefault();
                  void handleNotificationClick(notification);
                }}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-1.5 h-2 w-2 shrink-0 rounded-full",
                    notification.isRead ? "bg-transparent" : "bg-emerald-600"
                  )}
                />
                <span className="min-w-0 flex-1">
                  <span
                    className={cn(
                      "block truncate text-sm",
                      !notification.isRead && "font-semibold"
                    )}
                  >
                    {notification.title}
                  </span>
                  <span className="line-clamp-2 block text-xs text-muted-foreground">
                    {notification.message}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">
                    {formatNotificationDate(notification.createdAt)}
                  </span>
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function Navbar({ user: controlledUser, onSignOut }: NavbarProps = {}) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: session, isPending } = useSession();

  const sessionUser: SessionUser | null = session?.user
    ? {
        id: session.user.id,
        name: session.user.name ?? undefined,
        email: session.user.email ?? undefined,
        role: normalizeRole(session.user.role),
        image: session.user.image ?? undefined,
        avatarUrl: session.user.image ?? undefined,
      }
    : null;

  const user = controlledUser !== undefined ? controlledUser : sessionUser;
  const isLoading = controlledUser !== undefined ? false : isPending;
  const isLoggedIn = Boolean(user);

  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hash, setHash] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    const onHashChange = () => setHash(window.location.hash);

    onScroll();
    onHashChange();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("hashchange", onHashChange);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, []);

  // Close the mobile drawer whenever the route changes (e.g. browser back/forward).
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  const dashboardHref = getDashboardPath(user?.role);
  const profileHref = getProfilePath(user?.role);

  function isActiveLink(href: string): boolean {
    if (href === "/") return pathname === "/";
    if (href === "/#about") return pathname === "/" && hash === "#about";
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  async function handleSignOut() {
    console.log("logout button clicked");
    try {
      if (onSignOut) {
        await onSignOut();
      } else {
        const { error } = await signOut();
        clearToken();
        if (error) throw error;
      }
    } catch (signOutError) {
      console.error("Logout failed:", signOutError);
    } finally {
      setMobileOpen(false);
      router.push("/login");
      router.refresh();
    }
  }

  const desktopLinkClass = (href: string) =>
    cn(
      "rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-emerald-600/10 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:text-emerald-300",
      isActiveLink(href) &&
        "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
    );

  const mobileLinkClass = (href: string) =>
    cn(
      "flex items-center gap-3 rounded-lg px-3 py-2.5 text-base font-medium text-foreground transition-colors hover:bg-emerald-600/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
      isActiveLink(href) &&
        "bg-emerald-600/10 text-emerald-800 dark:text-emerald-300",
    );

  return (
    <header
      className={cn(
        "sticky top-0 z-50 w-full border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70",
        scrolled && "shadow-sm",
      )}
    >
      <div className="mx-auto grid h-16 w-full max-w-7xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-4 sm:px-6 lg:px-8">
        {/* Left: logo + brand */}
        <div className="min-w-0 justify-self-start">
          <Brand />
        </div>

        {/* Center: primary navigation (desktop) */}
        <nav
          aria-label="Primary"
          className="hidden items-center gap-1 justify-self-center lg:flex"
        >
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={desktopLinkClass(link.href)}
              aria-current={isActiveLink(link.href) ? "page" : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>

        {/* Right: auth actions (desktop) / placeholder while the session loads */}
        <div className="flex items-center justify-end gap-2 justify-self-end">
          {isLoading ? (
            <div
              className="hidden h-10 w-44 animate-pulse rounded-md bg-muted md:block"
              aria-hidden="true"
            />
          ) : isLoggedIn && user ? (
            <div className="hidden items-center gap-2 md:flex">
              <Button
                asChild
                variant="outline"
                className="gap-2 border-emerald-600/30 hover:bg-emerald-600/10"
              >
                <Link href={dashboardHref}>
                  <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
                  Dashboard
                </Link>
              </Button>

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="gap-2 px-2"
                    aria-label={`Open user menu for ${getDisplayName(user)}`}
                  >
                    <UserAvatar user={user} />
                    <span className="hidden max-w-32 truncate text-sm font-medium xl:inline">
                      {getDisplayName(user)}
                    </span>
                    <ChevronDown
                      className="h-4 w-4 opacity-60"
                      aria-hidden="true"
                    />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-56">
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col gap-0.5">
                      <span className="truncate font-semibold">
                        {getDisplayName(user)}
                      </span>
                      {user.email ? (
                        <span className="truncate text-xs text-muted-foreground">
                          {user.email}
                        </span>
                      ) : null}
                      <span className="text-xs capitalize text-muted-foreground">
                        {formatRole(user.role)}
                      </span>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link href={profileHref}>
                      <User aria-hidden="true" />
                      Profile
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild>
                    <Link href={dashboardHref}>
                      <LayoutDashboard aria-hidden="true" />
                      Dashboard
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={(event) => {
                      event.preventDefault();
                      void handleSignOut();
                    }}
                  >
                    <LogOut aria-hidden="true" />
                    Logout
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Button asChild variant="ghost">
                <Link href="/login">Login</Link>
              </Button>
              <Button
                asChild
                className="bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
              >
                <Link href="/register">Register</Link>
              </Button>
            </div>
          )}

          {isLoggedIn && user ? <NotificationBell userRole={user.role} /> : null}

          {/* Mobile / tablet: hamburger drawer */}
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="h-6 w-6" aria-hidden="true" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="right"
              className="flex w-[85vw] max-w-sm flex-col overflow-y-auto p-0"
            >
              <SheetHeader className="border-b px-5 py-4 pr-12">
                <SheetTitle>
                  <Brand onClick={() => setMobileOpen(false)} />
                </SheetTitle>
                <SheetDescription className="sr-only">
                  Navigation menu for the Smart Waste Collection and Recycling
                  Platform.
                </SheetDescription>
              </SheetHeader>

              <nav
                aria-label="Mobile"
                className="flex flex-col gap-1 px-3 py-4"
              >
                {NAV_LINKS.map((link) => {
                  const Icon = link.icon;
                  return (
                    <Link
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className={mobileLinkClass(link.href)}
                      aria-current={
                        isActiveLink(link.href) ? "page" : undefined
                      }
                    >
                      <Icon
                        className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      {link.label}
                    </Link>
                  );
                })}

                {isLoggedIn && user ? (
                  <Link
                    href={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className={mobileLinkClass(dashboardHref)}
                    aria-current={
                      isActiveLink(dashboardHref) ? "page" : undefined
                    }
                  >
                    <LayoutDashboard
                      className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                      aria-hidden="true"
                    />
                    Dashboard
                  </Link>
                ) : null}
              </nav>

              <div className="mt-auto border-t px-5 py-4">
                {isLoading ? (
                  <div
                    className="h-10 w-full animate-pulse rounded-md bg-muted"
                    aria-hidden="true"
                  />
                ) : isLoggedIn && user ? (
                  <div className="flex flex-col gap-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar user={user} className="h-11 w-11" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">
                          {getDisplayName(user)}
                        </p>
                        {user.email ? (
                          <p className="truncate text-xs text-muted-foreground">
                            {user.email}
                          </p>
                        ) : null}
                        <p className="text-xs capitalize text-muted-foreground">
                          {formatRole(user.role)}
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Button
                        asChild
                        variant="outline"
                        className="w-full justify-start gap-2"
                      >
                        <Link
                          href={profileHref}
                          onClick={() => setMobileOpen(false)}
                        >
                          <User className="h-4 w-4" aria-hidden="true" />
                          Profile
                        </Link>
                      </Button>
                      <Button
                        variant="outline"
                        className="w-full justify-start gap-2 text-destructive hover:text-destructive"
                        onClick={() => void handleSignOut()}
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Logout
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <Button
                      asChild
                      className="w-full bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      <Link
                        href="/register"
                        onClick={() => setMobileOpen(false)}
                      >
                        Register
                      </Link>
                    </Button>
                    <Button asChild variant="outline" className="w-full">
                      <Link href="/login" onClick={() => setMobileOpen(false)}>
                        Login
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
}

export default Navbar;
