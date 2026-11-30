"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronDown,
  FileText,
  Inbox,
  Layers,
  LogOut,
  MapPin,
  Megaphone,
  Plus,
  Shield,
  UserCog,
  Users,
} from "lucide-react";
import { LogoutButton } from "@/components/logout-button";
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
    { href: "/reports/submit", label: "File a Sumbong", icon: Plus },
    { href: "/reports", label: "Community Reports", icon: FileText },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: "/community", label: "Community Feed", icon: Users },
    { href: "/announcements", label: "Official Updates", icon: Megaphone },
    { href: "/map", label: "Incident Map", icon: MapPin },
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

  const renderLink = (item: NavItem) => {
    const active = isActiveLink(pathname, item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={item.href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-9 shrink-0 items-center gap-2 rounded-lg px-2.5 text-xs transition lg:w-full ${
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
          <span className="rounded border border-slate-700 px-1 py-[1px] text-[9px] font-bold tracking-[0.06em] text-slate-400">
            {item.pill}
          </span>
        )}
      </Link>
    );
  };

  return (
    <div
      id="civic-app-shell"
      className="min-h-dvh bg-white text-slate-900 lg:grid lg:grid-cols-[272px_minmax(0,1fr)]"
    >
      <aside className="flex flex-col gap-3 border-b border-slate-800 bg-slate-900 px-3.5 py-4 text-slate-200 lg:sticky lg:top-0 lg:h-dvh lg:min-h-0 lg:border-b-0 lg:border-r">
        <Link
          href={isStaff ? "/government" : "/dashboard"}
          className="flex items-center gap-2.5 px-0.5 pb-1"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-blue-600 shadow-[0_6px_16px_rgba(37,99,235,0.45)]">
            <Shield className="h-[18px] w-[18px] text-white" strokeWidth={2.6} />
          </span>
          <span className="min-w-0">
            <span className="block font-heading text-sm font-extrabold leading-4 tracking-tight text-white">
              CivicLink AI
            </span>
            <span className="block text-[10px] leading-3 text-slate-400">
              From sumbong to solusyon
            </span>
          </span>
        </Link>

        <div className="rounded-xl border border-slate-800 bg-slate-800/40 px-3 py-2">
          <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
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
          className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:gap-1 lg:overflow-visible lg:pb-0"
        >
          {links.map(renderLink)}

          {secondary.length > 0 && (
            <div className="hidden border-t border-slate-800 pt-2 lg:mt-2 lg:block">
              <p className="px-2.5 pb-1 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-500">
                More
              </p>
              <div className="flex flex-col gap-1">
                {secondary.map(renderLink)}
              </div>
            </div>
          )}
        </nav>

        {isStaff && (
        <div className="hidden rounded-xl border border-slate-800 bg-slate-800/40 p-3 lg:block">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-bold text-slate-200">
              Today&apos;s AI Triage Impact
            </p>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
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
        </div>
        )}

        <div className="mt-auto hidden border-t border-slate-800 pt-3 lg:block">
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
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-[1px] text-[9px] font-bold uppercase tracking-wide text-emerald-400">
              Online
            </span>
          </div>
          <LogoutButton
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-start gap-2 text-xs text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </LogoutButton>
        </div>
      </aside>

      <main className="min-w-0">{children}</main>
    </div>
  );
}
