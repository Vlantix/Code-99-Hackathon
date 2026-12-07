"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  Download,
  FileText,
  Inbox,
  Layers,
  LayoutDashboard,
  LogOut,
  MapPin,
  Megaphone,
  Menu,
  Plus,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { BrandLockup } from "@/components/brand-lockup";
import { isAndroid, isIos, isStandalone, promptInstall } from "@/lib/pwa-install";
import type { ScopeStats, Viewer } from "@/lib/reports";

type NavItem = {
  href: string;
  label: string;
  icon: typeof FileText;
  badge?: number;
  meta?: string;
  pill?: string;
};

function isActiveLink(pathname: string, href: string) {
  // Filtered views keep the main queue highlighted rather than guessing.
  if (href.includes("?view=")) return false;
  const path = href.split("?")[0];
  if (path === "/reports/submit") return pathname === "/reports/submit";
  if (path === "/reports") {
    return (
      pathname === "/reports" ||
      (pathname.startsWith("/reports/") && pathname !== "/reports/submit")
    );
  }
  if (path === "/government") {
    return (
      pathname === "/government" ||
      (pathname.startsWith("/government/") &&
        !pathname.startsWith("/government/staff"))
    );
  }
  return pathname === path || pathname.startsWith(`${path}/`);
}

function formatResponse(minutes: number | null) {
  if (minutes === null) return "—";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}

export function AppShell({
  viewer,
  stats,
  pendingCount,
  children,
}: {
  viewer: Viewer;
  stats: ScopeStats;
  pendingCount: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [installHelp, setInstallHelp] = useState<string | null>(null);

  // The dashboard never shows the automatic install prompt; this button is the
  // explicit way in. Browsers that block the native dialog get a one-line
  // hint here rather than a banner over the page.
  const startInstall = async () => {
    setInstallHelp(null);
    if (isStandalone()) {
      setInstallHelp("eSumbong is already installed on this device.");
      return;
    }
    const prompted = await promptInstall();
    if (prompted) return;
    setInstallHelp(
      isIos()
        ? "In Safari, tap Share, then choose Add to Home Screen."
        : isAndroid()
          ? "Open the browser menu (⋮), then choose Install app."
          : "Open your browser menu and choose Install app or Add to Home screen.",
    );
  };

  const isNavItemActive = (item: NavItem) => {
    const itemParams = new URLSearchParams(item.href.split("?")[1] ?? "");
    if (itemParams.has("view")) {
      return (
        pathname === "/government" &&
        searchParams.get("view") === itemParams.get("view")
      );
    }
    if (item.href === "/government" && searchParams.get("view")) {
      return false;
    }
    return isActiveLink(pathname, item.href);
  };
  const isStaff =
    viewer.role === "admin" || viewer.role === "barangay_official";

  const staffLinks: NavItem[] = [
    {
      href: "/government",
      label: "Inbox Triage Queue",
      icon: Inbox,
      badge: pendingCount,
    },
    {
      href: "/government?view=duplicates",
      label: "Duplicate Clusters",
      icon: Layers,
      meta: `${stats.duplicateClusters} active`,
    },
    {
      href: "/government?view=dispatched",
      label: "Approved & Dispatched",
      icon: CheckCircle2,
      meta: `${stats.dispatched}`,
    },
    {
      href: "/map",
      label: "Incident Map",
      icon: MapPin,
    },
  ];

  const staffSecondary: NavItem[] = [
    { href: "/reports", label: "All reports", icon: FileText },
    ...(viewer.role === "admin"
      ? [
          {
            href: "/government/staff",
            label: "Staff accounts",
            icon: UserCog,
          },
        ]
      : []),
    { href: "/announcements", label: "Official updates", icon: Megaphone },
  ];

  const residentLinks: NavItem[] = [
    { href: "/dashboard", label: "My Sumbong", icon: Inbox },
    { href: "/reports", label: "Community Reports", icon: FileText },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/community", label: "Community Feed", icon: Users },
  ];

  const residentSecondary: NavItem[] = [
    { href: "/reports/submit", label: "File a Sumbong", icon: Plus },
    { href: "/announcements", label: "Official Updates", icon: Megaphone },
    { href: "/identity", label: "Verify identity", icon: ShieldCheck },
  ];

  const links = isStaff ? staffLinks : residentLinks;
  const secondary = isStaff ? staffSecondary : residentSecondary;
  const officeLabel =
    viewer.barangayName ??
    (viewer.role === "admin" ? "Citywide — all barangays" : "No barangay assigned");
  const roleLabel =
    viewer.role === "admin"
      ? "City Administrator"
      : viewer.role === "barangay_official"
        ? "Barangay Desk Officer"
        : "Resident account";

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileMenuOpen(false);
    };

    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", closeOnEscape);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", closeOnEscape);
    };
  }, [mobileMenuOpen]);

  // The bottom bar mirrors the reference: two tabs either side of the raised
  // action, so the primary task is always one thumb-tap away.
  const mobileTabs: { href: string; label: string; icon: typeof FileText; badge?: number }[] =
    isStaff
      ? [
          { href: "/government", label: "Queue", icon: Inbox, badge: pendingCount },
          { href: "/reports", label: "Reports", icon: FileText },
          { href: "/map", label: "Map", icon: MapPin },
          { href: "more", label: "More", icon: Menu },
        ]
      : [
          { href: "/dashboard", label: "Overview", icon: LayoutDashboard },
          { href: "/reports", label: "Reports", icon: FileText },
          { href: "/community", label: "Community", icon: Users },
          { href: "more", label: "More", icon: Menu },
        ];

  const moreLinks: NavItem[] = isStaff
    ? [
        ...staffLinks.filter(
          (item) => item.href !== "/government" && item.href !== "/map",
        ),
        ...staffSecondary,
        { href: "/notifications", label: "Notifications", icon: Bell },
      ]
    : [...residentLinks, ...residentSecondary].filter(
        (item) =>
          !["/dashboard", "/reports", "/reports/submit", "/community"].includes(
            item.href,
          ),
      );

  const homeHref = isStaff ? "/government" : "/dashboard";
  const submitActive = pathname === "/reports/submit";
  // The map is a full-bleed canvas, so it should not reserve room for the
  // mobile bottom bar the way document pages do.
  const isMapPage = pathname === "/map";

  const renderLink = (item: NavItem) => {
    const active = isNavItemActive(item);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-10 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs transition lg:min-h-9 lg:w-full ${
          active
            ? "bg-blue-600 font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.35)]"
            : "font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
        }`}
      >
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${
            active ? "text-white" : "text-slate-500"
          }`}
          strokeWidth={2.1}
        />
        <span className="flex-1 whitespace-nowrap">{item.label}</span>
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`rounded-md px-1.5 py-[1px] text-[10px] font-bold ${
              active ? "bg-white/20 text-white" : "bg-slate-800 text-slate-200"
            }`}
          >
            {item.badge}
          </span>
        )}
        {item.meta && (
          <span
            className={`text-[10px] font-medium ${
              active ? "text-white/70" : "text-slate-500"
            }`}
          >
            {item.meta}
          </span>
        )}
        {item.pill && (
          <span className="rounded border border-slate-700 px-1 py-[1px] text-[10px] font-bold tracking-[0.06em] text-slate-400">
            {item.pill}
          </span>
        )}
      </Link>
    );
  };

  const renderMobileTab = (item: (typeof mobileTabs)[number]) => {
    const active =
      item.href === "more" ? mobileMenuOpen : isActiveLink(pathname, item.href);
    const Icon = item.icon;
    const body = (
      <>
        <span className="relative">
          <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} />
          {item.badge !== undefined && item.badge > 0 && (
            <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[10px] font-bold leading-4 text-white">
              {item.badge > 9 ? "9+" : item.badge}
            </span>
          )}
        </span>
        <span className="leading-3">{item.label}</span>
      </>
    );
    const className = `flex min-h-[52px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold transition ${
      active
        ? "text-blue-400"
        : "text-slate-400 hover:text-slate-200 active:bg-slate-800"
    }`;

    if (item.href === "more") {
      return (
        <button
          key="more"
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-expanded={mobileMenuOpen}
          className={className}
        >
          {body}
        </button>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={className}
      >
        {body}
      </Link>
    );
  };

  return (
    <div
      id="civic-app-shell"
      className="min-h-dvh bg-white text-slate-900 lg:grid lg:grid-cols-[312px_minmax(0,1fr)]"
    >
      {/* ------------------------------------------------ mobile app bar only */}
      <header
        className="sticky top-0 z-30 border-b border-slate-800 bg-slate-900 text-slate-200 lg:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="flex h-14 items-center justify-between px-3.5">
          <Link href={homeHref} className="flex items-center">
            <BrandLockup tone="dark" size="sm" />
          </Link>

          <div className="flex items-center gap-1">
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <Bell className="h-5 w-5" />
            {isStaff && pendingCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-slate-900">
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open account and navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white ring-2 ring-slate-700/70 transition active:scale-95"
          >
            {viewer.initials}
          </button>
          </div>
        </div>
      </header>

      <aside className="hidden flex-col gap-2 border-b border-slate-800 bg-slate-900 px-3.5 py-4 text-slate-200 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:min-h-0 lg:border-b-0 lg:border-r">
        <Link
          href={homeHref}
          className="flex shrink-0 items-center px-0.5 pb-1"
        >
          <BrandLockup tone="dark" size="md" />
        </Link>

        <div className="shrink-0 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
            {isStaff ? "Active office / LGU" : "Your barangay"}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
              {officeLabel}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          </div>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex gap-1 overflow-x-auto scroll-smooth pb-1 touch-pan-x lg:min-h-0 lg:flex-1 lg:flex-col lg:gap-1 lg:overflow-x-hidden lg:overflow-y-auto lg:pb-0"
        >
          <p className="hidden shrink-0 px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 lg:block">
            {isStaff ? "Queue" : "My barangay"}
          </p>
          {links.map(renderLink)}

          {secondary.length > 0 && (
            <div className="hidden border-t border-slate-800 pt-2 lg:mt-2 lg:block">
              <p className="px-2.5 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                More
              </p>
              <div className="flex flex-col gap-1">
                {secondary.map(renderLink)}
              </div>
            </div>
          )}
        </nav>

        {/* A disclosure, not a viewport-height gate: collapsed it is one row,
            so the nav keeps its room at any window height; opening it pushes
            the nav into its own scroll area instead of clipping a link. */}
        {isStaff && (
        <details className="group shrink-0 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11px] font-bold text-slate-200 [&::-webkit-details-marker]:hidden">
            <span className="flex-1">
              Today&apos;s AI Triage Impact
            </span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-500 transition-transform group-open:rotate-180" />
          </summary>
          <div className="mt-2 grid grid-cols-2 gap-1.5">
            {[
              {
                value: stats.urgent,
                label: "Urgent Surfaced",
                tone: "text-red-400",
              },
              {
                value: stats.needsReview,
                label: "Needs Review",
                tone: "text-amber-400",
              },
              {
                value: stats.duplicates,
                label: "Dupes Merged",
                tone: "text-blue-400",
              },
              {
                value: formatResponse(stats.avgResponseMinutes),
                label: "Avg Response",
                tone: "text-emerald-400",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-2"
              >
                <p
                  className={`font-heading text-base font-extrabold leading-5 ${item.tone}`}
                >
                  {item.value}
                </p>
                <p className="mt-0.5 text-[10px] leading-3 text-slate-400">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </details>
        )}

        <div className="mt-auto hidden shrink-0 border-t border-slate-800 pt-3 lg:block">
          <div className="flex items-center gap-2 px-0.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
              {viewer.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-white">
                {viewer.fullName}
              </span>
              <span className="block truncate text-[10px] text-slate-400">
                {roleLabel}
              </span>
            </span>
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-[1px] text-[10px] font-bold uppercase tracking-wide text-emerald-400">
              Online
            </span>
          </div>
          <button
            type="button"
            onClick={() => void startInstall()}
            className="mt-2 flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Install app
          </button>
          {installHelp && (
            <p className="mt-1.5 rounded-lg border border-slate-800 bg-slate-800/40 px-2.5 py-2 text-[10.5px] leading-4 text-slate-400">
              {installHelp}
            </p>
          )}
          <LogoutButton
            variant="ghost"
            size="sm"
            className="mt-1 w-full justify-start gap-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </LogoutButton>
        </div>
      </aside>

      {/* `overflow-x-clip` keeps a wide child (map canvases, long tables) from
          widening the page and shifting the whole mobile layout sideways. */}
      <main
        className={`min-w-0 overflow-x-clip ${
          isMapPage
            ? "pb-0"
            : "pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0"
        }`}
      >
        {children}
      </main>

      {/* --------------------------------------------- mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-900/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="relative mx-auto grid max-w-md grid-cols-5 items-stretch px-1.5 pt-1">
          {mobileTabs.slice(0, 2).map(renderMobileTab)}
          <span aria-hidden />
          {mobileTabs.slice(2).map(renderMobileTab)}

          <Link
            href="/reports/submit"
            aria-label="File a sumbong"
            aria-current={submitActive ? "page" : undefined}
            className={`absolute -top-5 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full text-white ring-4 ring-slate-900 transition active:scale-95 ${
              submitActive
                ? "bg-blue-500 shadow-[0_10px_28px_rgba(37,99,235,0.6)]"
                : "bg-[#2563eb] shadow-[0_10px_24px_rgba(37,99,235,0.45)] hover:bg-blue-700"
            }`}
          >
            <Plus className="h-7 w-7" strokeWidth={2.6} />
          </Link>
        </div>
      </nav>

      {/* ---------------------------------------------------------- more sheet */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Account and navigation"
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-slate-800 bg-slate-900 px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 text-slate-200 shadow-[0_-16px_40px_rgba(2,6,23,0.5)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700" />

            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                {viewer.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-white">
                  {viewer.fullName}
                </span>
                <span className="block truncate text-[10.5px] text-slate-400">
                  {roleLabel} · {officeLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                {isStaff ? "Active office / LGU" : "Your barangay"}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-white">
                  {officeLabel}
                </span>
              </div>
            </div>

            <nav aria-label="More navigation" className="mt-3 space-y-1">
              {moreLinks.map((item) => {
                const Icon = item.icon;
                const active = isNavItemActive(item);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex min-h-11 items-center gap-2.5 rounded-lg px-3 text-[12px] transition ${
                      active
                        ? "bg-blue-600 font-semibold text-white"
                        : "font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={2.1} />
                    <span className="flex-1">{item.label}</span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span className="rounded-md bg-white/20 px-1.5 py-[1px] text-[10px] font-bold text-white">
                        {item.badge}
                      </span>
                    )}
                    {item.meta && (
                      <span className="text-[10px] font-medium text-slate-400">
                        {item.meta}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-3 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void startInstall();
                }}
                className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-[12px] font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
              >
                <Download className="h-4 w-4" />
                Install app
              </button>
              {installHelp && (
                <p className="mt-1.5 rounded-lg border border-slate-800 bg-slate-800/40 px-3 py-2 text-[11px] leading-4 text-slate-400">
                  {installHelp}
                </p>
              )}
              <LogoutButton
                variant="ghost"
                size="sm"
                className="h-10 w-full justify-start gap-2 text-[12px] text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                <LogOut className="h-4 w-4" />
                Sign out
              </LogoutButton>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
