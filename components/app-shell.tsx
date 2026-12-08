"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Bell,
  BriefcaseBusiness,
  Camera,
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
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
import { BrandLockup } from "@/components/brand-lockup";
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
        !pathname.startsWith("/government/staff") &&
        !pathname.startsWith("/government/identity"))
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
  const isMapPage = pathname === "/map";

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
            href: "/government/identity",
            label: "Identity review",
            icon: ShieldCheck,
          },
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
    { href: "/reports/submit", label: "File a Sumbong", icon: Camera },
    { href: "/reports", label: "Community Reports", icon: FileText },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/community", label: "Community Feed", icon: Users },
    { href: "/announcements", label: "Official Updates", icon: Megaphone },
    { href: "/identity", label: "Verify identity", icon: ShieldCheck },
  ];

  const links = isStaff ? staffLinks : residentLinks;
  const secondary = isStaff ? staffSecondary : [];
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
          { href: "/announcements", label: "Updates", icon: Megaphone },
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
    : residentLinks.filter(
        (item) =>
          !["/dashboard", "/reports", "/reports/submit", "/community"].includes(
            item.href,
          ),
      );

  const homeHref = isStaff ? "/government" : "/dashboard";
  const submitActive = pathname === "/reports/submit";
  // Staff cannot file a report, so the raised action stops pretending to: it
  // becomes the incident map, which is also why "Map" left the staff tabs.
  const actionHref = isStaff ? "/map" : "/reports/submit?camera=1";
  const actionActive = isStaff ? isMapPage : submitActive;
  const actionLabel = isStaff
    ? "Open the incident map"
    : "Take a photo and file a sumbong";

  const renderLink = (item: NavItem) => {
    const active = isNavItemActive(item);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs transition lg:w-full ${
          active
            ? "bg-[#2563eb] font-semibold text-white shadow-[0_6px_16px_rgba(37,99,235,0.35)]"
            : "font-medium text-[#94a3b8] hover:bg-[#1e293b] hover:text-white"
        }`}
      >
        <Icon
          className={`h-3.5 w-3.5 shrink-0 ${
            active ? "text-white" : "text-[#64748b]"
          }`}
          strokeWidth={2.1}
        />
        <span className="flex-1 whitespace-nowrap">{item.label}</span>
        {item.badge !== undefined && item.badge > 0 && (
          <span
            className={`rounded-md px-1.5 py-[1px] text-[10px] font-bold ${
              active ? "bg-white/20 text-white" : "bg-[#1e293b] text-[#e2e8f0]"
            }`}
          >
            {item.badge}
          </span>
        )}
        {item.meta && (
          <span
            className={`text-[10px] font-medium ${
              active ? "text-white/80" : "text-[#64748b]"
            }`}
          >
            {item.meta}
          </span>
        )}
        {item.pill && (
          <span className="rounded border border-slate-700 px-1 py-[1px] text-[9px] font-bold tracking-[0.06em] text-[#94a3b8]">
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
            <span className="absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-red-500 px-1 text-center text-[9px] font-bold leading-4 text-white">
              {item.badge > 9 ? "9+" : item.badge}
            </span>
          )}
        </span>
        <span className="leading-3">{item.label}</span>
      </>
    );
    const className = `flex min-h-[52px] w-full flex-col items-center justify-center gap-1 rounded-lg px-1 text-[10px] font-semibold transition ${
      active
        ? "text-[#93c5fd]"
        : "text-[#94a3b8] hover:text-[#e2e8f0] active:bg-[#1e293b]"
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
      className="min-h-dvh bg-[#f8fafc] text-[#0f172a] lg:grid lg:grid-cols-[320px_minmax(0,1fr)]"
    >
      {/* ------------------------------------------------ mobile app bar only */}
      <header
        className="sticky top-0 z-30 border-b border-[#334155] bg-[#0f172a] text-[#e2e8f0] lg:hidden"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="flex h-14 items-center justify-between gap-3 px-4">
          <Link href={homeHref} className="flex min-w-0 items-center">
            <BrandLockup tone="dark" size="md" />
          </Link>

          <div className="flex shrink-0 items-center gap-1">
          <Link
            href="/notifications"
            aria-label="Notifications"
            className="relative flex h-10 w-10 items-center justify-center rounded-lg text-[#cbd5e1] transition hover:bg-[#1e293b] hover:text-white"
          >
            <Bell className="h-5 w-5" />
            {isStaff && pendingCount > 0 && (
              <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white ring-2 ring-[#0f172a]">
                {pendingCount > 9 ? "9+" : pendingCount}
              </span>
            )}
          </Link>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open account and navigation menu"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2563eb] text-[10px] font-bold text-white ring-2 ring-[#334155] transition active:scale-95"
          >
            {viewer.initials}
          </button>
          </div>
        </div>
      </header>

      <aside className="hidden flex-col gap-3 border-b border-[#334155] bg-[#0f172a] px-3.5 py-4 text-[#e2e8f0] lg:sticky lg:top-0 lg:flex lg:h-dvh lg:min-h-0 lg:border-b-0 lg:border-r">
        <Link
          href={homeHref}
          className="flex items-center px-0.5 pb-1"
        >
          <BrandLockup tone="dark" size="md" />
        </Link>

        <div className="rounded-xl border border-[#334155] bg-[#1e293b]/70 px-3 py-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#64748b]">
            {isStaff ? "Active office / LGU" : "Your barangay"}
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
            <span className="min-w-0 flex-1 truncate text-xs font-semibold text-white">
              {officeLabel}
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#64748b]" />
          </div>
        </div>

        <nav
          aria-label="Main navigation"
          className="flex gap-1 overflow-x-auto scroll-smooth pb-1 touch-pan-x lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
        >
          {links.map(renderLink)}

          {secondary.length > 0 && (
            <div className="hidden border-t border-[#334155] pt-2 lg:mt-2 lg:block">
              <p className="px-2.5 pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[#64748b]">
                More
              </p>
              <div className="flex flex-col gap-1">
                {secondary.map(renderLink)}
              </div>
            </div>
          )}
        </nav>

        {isStaff && (
        <div className="hidden rounded-xl border border-[#334155] bg-[#1e293b]/70 p-3 lg:block">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-[#e2e8f0]">
              Today&apos;s AI Triage Impact
            </p>
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
          </div>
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
                tone: "text-[#93c5fd]",
              },
              {
                value: formatResponse(stats.avgResponseMinutes),
                label: "Avg Response",
                tone: "text-blue-400",
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-lg border border-[#334155] bg-[#0f172a]/60 px-2.5 py-2"
              >
                <p
                  className={`font-heading text-base font-extrabold leading-5 ${item.tone}`}
                >
                  {item.value}
                </p>
                <p className="mt-0.5 text-[10px] leading-3 text-[#94a3b8]">
                  {item.label}
                </p>
              </div>
            ))}
          </div>
        </div>
        )}

        <div className="mt-auto hidden border-t border-[#334155] pt-3 lg:block">
          <div className="flex items-center gap-2 px-0.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-bold text-white">
              {viewer.initials}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-white">
                {viewer.fullName}
              </span>
              <span className="block truncate text-[10px] text-[#94a3b8]">
                {roleLabel}
              </span>
            </span>
            <span className="rounded border border-blue-500/30 bg-blue-500/10 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-blue-400">
              Online
            </span>
          </div>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event("esumbong:install"))}
            className="mt-2 flex h-9 w-full items-center gap-2 rounded-lg px-2.5 text-xs font-medium text-[#94a3b8] transition hover:bg-[#1e293b] hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Install app
          </button>
          <LogoutButton
            variant="ghost"
            size="sm"
            className="mt-1 w-full justify-start gap-2 text-xs text-[#94a3b8] hover:bg-[#1e293b] hover:text-white"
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
            : "pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-0"
        }`}
      >
        {children}
      </main>

      {/* --------------------------------------------- mobile bottom navigation */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#334155] bg-[#0f172a]/95 backdrop-blur lg:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="relative mx-auto grid max-w-md grid-cols-5 items-stretch px-1.5 pt-1">
          {mobileTabs.slice(0, 2).map(renderMobileTab)}
          <span aria-hidden />
          {mobileTabs.slice(2).map(renderMobileTab)}

          <Link
            href={actionHref}
            aria-label={actionLabel}
            title={actionLabel}
            aria-current={actionActive ? "page" : undefined}
            className={`absolute -top-5 left-1/2 flex h-14 w-14 -translate-x-1/2 items-center justify-center rounded-full text-white ring-4 ring-[#0f172a] transition active:scale-95 ${
              actionActive
                ? "bg-[#2563eb] shadow-[0_10px_28px_rgba(37,99,235,0.6)]"
                : "bg-[#2563eb] shadow-[0_10px_24px_rgba(37,99,235,0.45)] hover:bg-[#1d4ed8]"
            }`}
          >
            {isStaff ? (
              <MapPin className="h-7 w-7" strokeWidth={2.2} />
            ) : (
              <Camera className="h-7 w-7" strokeWidth={2.2} />
            )}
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
            className="absolute inset-0 bg-[#020617]/70 backdrop-blur-sm"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Account and navigation"
            className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-2xl border-t border-[#334155] bg-[#0f172a] px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3 text-[#e2e8f0] shadow-[0_-16px_40px_rgba(2,6,23,0.5)]"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-slate-700" />

            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2563eb] text-[11px] font-bold text-white">
                {viewer.initials}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-white">
                  {viewer.fullName}
                </span>
                <span className="block truncate text-[10.5px] text-[#94a3b8]">
                  {roleLabel} · {officeLabel}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[#94a3b8] transition hover:bg-[#1e293b] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-3 rounded-xl border border-[#334155] bg-[#1e293b]/70 px-3 py-2">
              <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#64748b]">
                {isStaff ? "Active office / LGU" : "Your barangay"}
              </p>
              <div className="mt-1 flex items-center gap-1.5">
                <BriefcaseBusiness className="h-3.5 w-3.5 shrink-0 text-[#94a3b8]" />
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
                        ? "bg-[#2563eb] font-semibold text-white"
                        : "font-medium text-[#cbd5e1] hover:bg-[#1e293b] hover:text-white"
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
                      <span className="text-[10px] font-medium text-[#94a3b8]">
                        {item.meta}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>

            <div className="mt-3 border-t border-[#334155] pt-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  window.dispatchEvent(new Event("esumbong:install"));
                }}
                className="flex h-10 w-full items-center gap-2 rounded-lg px-3 text-[12px] font-medium text-[#cbd5e1] transition hover:bg-[#1e293b] hover:text-white"
              >
                <Download className="h-4 w-4" />
                Install app
              </button>
              <LogoutButton
                variant="ghost"
                size="sm"
                className="h-10 w-full justify-start gap-2 text-[12px] text-[#cbd5e1] hover:bg-[#1e293b] hover:text-white"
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
