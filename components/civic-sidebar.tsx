"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronDown,
  FileText,
  Languages,
  LogOut,
  MapPin,
  Plus,
  Shield,
  Users,
} from "lucide-react";
import type { UserRole } from "@/lib/types";
import { LogoutButton } from "@/components/logout-button";

export type CivicBarangayOption = {
  id: string;
  name: string;
  city: string | null;
};

type CivicSidebarProps = {
  role?: UserRole | null;
  userEmail?: string | null;
  barangays?: CivicBarangayOption[];
  selectedBarangayId?: string;
  onBarangayChange?: (id: string) => void;
};

const primaryLinks = [
  {
    href: "/reports/submit",
    label: "Submit a Sumbong",
    icon: Plus,
  },
  {
    href: "/reports",
    label: "Track My Reports",
    icon: FileText,
  },
  {
    href: "/notifications",
    label: "Neighbor Alerts",
    icon: Bell,
  },
  {
    href: "/reports?status=resolved",
    label: "Resolved Issues",
    icon: Check,
  },
  {
    href: "/map",
    label: "Barangay Services",
    icon: MapPin,
  },
  {
    href: "/community",
    label: "Community Feed",
    icon: Users,
  },
  {
    href: "/announcements",
    label: "Official Updates",
    icon: BriefcaseBusiness,
  },
];

function getBarangayLabel(barangay: CivicBarangayOption) {
  return barangay.city
    ? `Brgy. ${barangay.name} (${barangay.city})`
    : `Brgy. ${barangay.name}`;
}

export function CivicSidebar({
  role = "citizen",
  userEmail,
  barangays,
  selectedBarangayId,
  onBarangayChange,
}: CivicSidebarProps) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initials = userEmail
    ? (userEmail
        .split("@")[0]
        .split(/[._-]+/)
        .map((part) => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "U")
    : "U";
  const hasControlledBarangays =
    barangays !== undefined &&
    selectedBarangayId !== undefined &&
    onBarangayChange !== undefined;
  const activeBarangay = barangays?.find(
    (barangay) => barangay.id === selectedBarangayId,
  );
  const activeLabel = activeBarangay
    ? getBarangayLabel(activeBarangay)
    : "Brgy. Jaro Hall (Iloilo)";
  const isOfficial = role === "admin" || role === "barangay_official";
  const roleLabel =
    role === "admin"
      ? "City Admin"
      : role === "barangay_official"
        ? "Barangay Official"
        : "Resident Portal";
  const visiblePrimaryLinks = primaryLinks.filter(
    ({ href }) => href !== "/reports/submit" || role === "citizen",
  );

  const isLinkActive = (href: string) => {
    const path = href.split("?")[0];
    if (path === "/reports") {
      const showingResolved = searchParams.get("status") === "resolved";
      return pathname === path && (href.includes("status=resolved")
        ? showingResolved
        : !showingResolved);
    }
    if (path === "/reports/submit") {
      return (
        pathname === path ||
        (pathname === "/dashboard" && href === "/reports/submit")
      );
    }
    return pathname === path || pathname.startsWith(`${path}/`);
  };

  return (
    <aside className="flex flex-col border-b border-slate-800 bg-[#0b1220] px-3 py-4 text-slate-200 lg:sticky lg:top-0 lg:h-dvh lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:px-3.5">
      <Link href="/dashboard" className="mb-4 flex shrink-0 items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm shadow-blue-950/40">
          <Shield className="h-[17px] w-[17px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-[13px] font-extrabold tracking-tight text-white">
            CivicLink AI
          </span>
          <span className="block text-[9px] leading-3 text-slate-400">
            From sumbong to solusyon
          </span>
        </span>
      </Link>

      <label className="mb-3 block shrink-0">
        <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
          Your barangay
        </span>
        <span className="relative block">
          <select
            aria-label="Select your barangay"
            value={hasControlledBarangays ? selectedBarangayId : ""}
            onChange={(event) => onBarangayChange?.(event.target.value)}
            disabled={!hasControlledBarangays}
            className="h-9 w-full appearance-none rounded-md border border-slate-700 bg-slate-900 px-2.5 pr-7 text-[10px] font-semibold text-slate-200 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/30 disabled:cursor-default disabled:opacity-100"
          >
            {hasControlledBarangays && barangays.length > 0 ? (
              barangays.map((barangay) => (
                <option key={barangay.id} value={barangay.id}>
                  {getBarangayLabel(barangay)}
                </option>
              ))
            ) : (
              <option value="">{activeLabel}</option>
            )}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2 top-2.5 h-3.5 w-3.5 text-slate-500" />
        </span>
      </label>

      <nav
        aria-label="Community navigation"
        className="flex gap-1 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0"
      >
        {visiblePrimaryLinks.map(({ href, label, icon: Icon }) => {
          const active = isLinkActive(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-9 shrink-0 items-center gap-2 rounded-md px-2.5 text-[10px] transition ${
                active
                  ? "bg-blue-600 font-bold text-white shadow-sm shadow-blue-950/20"
                  : "font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
              } lg:w-full`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span className="flex-1">{label}</span>
            </Link>
          );
        })}
        {isOfficial && (
          <Link
            href="/government"
            aria-current={pathname.startsWith("/government") ? "page" : undefined}
            className={`flex min-h-9 shrink-0 items-center gap-2 rounded-md px-2.5 text-[10px] transition lg:w-full ${
              pathname.startsWith("/government")
                ? "bg-blue-600 font-bold text-white"
                : "font-medium text-slate-400 hover:bg-slate-800 hover:text-white"
            }`}
          >
            <BriefcaseBusiness className="h-3.5 w-3.5" />
            <span className="flex-1">
              {role === "admin" ? "City Operations" : "Office Queue"}
            </span>
          </Link>
        )}
      </nav>

      <div className="mt-auto border-t border-slate-800 pt-3">
        <div className="hidden items-center gap-2 lg:flex">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-700 text-[9px] font-bold text-white">
            {initials}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[10px] font-bold text-slate-200">
              {roleLabel}
            </span>
            <span className="text-[9px] text-slate-400">
              {role === "citizen"
                ? "Resident account"
                : role === "admin"
                  ? "Citywide access"
                  : "Office access"}
            </span>
          </span>
        </div>
        <div className="hidden items-center gap-1 pt-3 text-[9px] text-slate-400 lg:flex">
          <Languages className="h-3 w-3" />
          English
          <span className="mx-0.5 text-slate-700">·</span>
          Hiligaynon
          <span className="mx-0.5 text-slate-700">·</span>
          Tagalog
        </div>
        <LogoutButton
          variant="ghost"
          size="sm"
          className="mt-3 w-full justify-start gap-2 text-slate-300 hover:bg-slate-800 hover:text-white lg:mt-4"
        >
          <LogOut className="h-3.5 w-3.5" />
          Log out
        </LogoutButton>
      </div>
    </aside>
  );
}
