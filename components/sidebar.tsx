"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  FileText,
  PlusCircle,
  MessageSquare,
  Map,
  Megaphone,
  Inbox,
  BarChart3,
  Settings,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

interface SidebarProps {
  className?: string;
  defaultCollapsed?: boolean;
  isOpen?: boolean;
  onToggle?: () => void;
  role?: UserRole;
}

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

const mainNavItems: NavItem[] = [
  { title: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { title: "My Reports", href: "/reports", icon: FileText },
  { title: "Submit Report", href: "/reports/submit", icon: PlusCircle },
  { title: "Community Feed", href: "/community", icon: MessageSquare },
  { title: "Incident Map", href: "/map", icon: Map },
  { title: "Announcements", href: "/announcements", icon: Megaphone },
];

const adminNavItems: NavItem[] = [
  { title: "Citywide Queue", href: "/government", icon: Inbox, badge: "8" },
  { title: "Analytics", href: "/government?tab=analytics", icon: BarChart3 },
  { title: "Manage Reports", href: "/government?tab=manage", icon: Settings },
];

export function Sidebar({
  className,
  defaultCollapsed = false,
  isOpen,
  onToggle,
  role = "citizen",
}: SidebarProps) {
  const [uncontrolledCollapsed, setUncontrolledCollapsed] = useState(defaultCollapsed);
  const collapsed = isOpen !== undefined ? !isOpen : uncontrolledCollapsed;
  const handleToggle = () => {
    if (onToggle) {
      onToggle();
    } else {
      setUncontrolledCollapsed(!uncontrolledCollapsed);
    }
  };
  const pathname = usePathname();
  const staffNavItems: NavItem[] =
    role === "admin"
      ? adminNavItems
      : role === "barangay_official"
        ? [{ title: "Barangay Queue", href: "/government", icon: Inbox }]
        : [];
  const roleLabel =
    role === "admin"
      ? "Admin"
      : role === "barangay_official"
        ? "Barangay Official"
        : "Citizen";

  const isItemActive = (href: string) => {
    const [pathPart, queryPart] = href.split("?");

    if (queryPart) {
      if (typeof window !== "undefined") {
        return (
          pathname === pathPart &&
          window.location.search.includes(queryPart)
        );
      }
      return pathname === pathPart;
    }

    if (pathPart === "/dashboard") {
      return pathname === "/dashboard";
    }

    return pathname === pathPart || pathname.startsWith(`${pathPart}/`);
  };

  return (
    <aside
      className={cn(
        "fixed left-0 top-16 z-30 flex flex-col h-[calc(100vh-4rem)] border-r border-border/60 bg-card/95 backdrop-blur-md transition-all duration-300 ease-in-out select-none",
        collapsed
          ? "w-16 -translate-x-full md:translate-x-0"
          : "w-64 translate-x-0 shadow-lg md:shadow-none",
        className
      )}
    >
      {/* Toggle collapse button */}
      <Button
        variant="outline"
        size="icon"
        onClick={handleToggle}
        className="absolute -right-3.5 top-6 z-20 h-7 w-7 rounded-full border border-border bg-background shadow-md hover:bg-muted text-muted-foreground hover:text-foreground"
        aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        {collapsed ? (
          <ChevronRight className="h-3.5 w-3.5" />
        ) : (
          <ChevronLeft className="h-3.5 w-3.5" />
        )}
      </Button>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* Main Section */}
        <div className="space-y-1">
          {!collapsed && (
            <h3 className="px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80 mb-2">
              Main Menu
            </h3>
          )}
          <nav className="space-y-1">
            {mainNavItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.title : undefined}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors group relative",
                    active
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                      active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  {!collapsed && (
                    <span className="truncate flex-1">{item.title}</span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {staffNavItems.length > 0 && (
          <div className="space-y-1 pt-2 border-t border-border/50">
            {!collapsed && (
              <div className="px-3 flex items-center justify-between mb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground/80">
                  {role === "admin" ? "Administration" : "Barangay Office"}
                </h3>
                <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-teal-100 text-teal-700 dark:bg-teal-950 dark:text-teal-300">
                  {role === "admin" ? "Admin" : "Official"}
                </span>
              </div>
            )}
            <nav className="space-y-1">
              {staffNavItems.map((item) => {
              const Icon = item.icon;
              const active = isItemActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.title : undefined}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors group relative",
                    active
                      ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-transform group-hover:scale-105",
                      active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-foreground"
                    )}
                  />
                  {!collapsed && (
                    <>
                      <span className="truncate flex-1">{item.title}</span>
                      {item.badge && (
                        <Badge
                          variant="secondary"
                          className={cn(
                            "px-1.5 py-0 text-[10px] font-bold h-4 shrink-0",
                            active
                              ? "bg-primary-foreground/20 text-primary-foreground"
                              : "bg-primary/10 text-primary"
                          )}
                        >
                          {item.badge}
                        </Badge>
                      )}
                    </>
                  )}
                </Link>
              );
              })}
            </nav>
          </div>
        )}
      </div>

      {/* User Info at Bottom */}
      <div className="p-3 border-t border-border/60 bg-muted/20">
        <div
          className={cn(
            "flex items-center gap-3 rounded-xl p-1.5 transition-colors hover:bg-muted/50",
            collapsed && "justify-center p-0"
          )}
        >
          <Avatar className="h-9 w-9 border border-border/80 shrink-0">
            <AvatarImage src="" alt="Juan Dela Cruz" />
            <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
              JD
            </AvatarFallback>
          </Avatar>

          {!collapsed && (
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-foreground truncate leading-tight">
                Juan Dela Cruz
              </p>
              <div className="flex items-center gap-1.5 mt-0.5">
                <Badge
                  variant="outline"
                  className="px-1.5 py-0 text-[10px] font-semibold text-primary border-primary/30 bg-primary/5"
                >
                  {roleLabel}
                </Badge>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
