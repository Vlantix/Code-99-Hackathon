"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import {
  LayoutDashboard,
  FileText,
  Users,
  MapPin,
  Bell,
  Menu,
  X,
  LogOut,
  FilePlus,
  Building,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { NotificationPanel } from "@/components/notification-panel";
import { LogoutButton } from "@/components/logout-button";
import { Notification } from "@/lib/types";
import type { UserRole } from "@/lib/types";
import { cn } from "@/lib/utils";

const defaultNavLinks = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/reports", label: "Reports", icon: FileText },
  { href: "/community", label: "Community", icon: Users },
  { href: "/map", label: "Map", icon: MapPin },
];

const mockNotifications: Notification[] = [
  {
    id: "notif-1",
    type: "status_update",
    title: "Report Status Updated",
    message: "Your report #1024 (Damaged Pavement) was moved to In Progress.",
    relatedComplaintId: "1024",
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
  },
  {
    id: "notif-2",
    type: "assignment",
    title: "Official Assigned",
    message: "Engineer Ramos was assigned to assess the drainage issue in Brgy. San Jose.",
    relatedComplaintId: "1018",
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
  },
  {
    id: "notif-3",
    type: "announcement",
    title: "Water Service Interruption",
    message: "Scheduled pipeline maintenance from 10:00 PM to 4:00 AM tonight.",
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
  },
];

export interface NavbarProps {
  onMenuToggle?: () => void;
  role?: UserRole;
}

export function Navbar({ onMenuToggle, role = "citizen" }: NavbarProps = {}) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const roleLabel =
    role === "admin"
      ? "Administrator"
      : role === "barangay_official"
        ? "Barangay Official"
        : "Citizen";

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 w-full border-b border-border/60 bg-background/80 backdrop-blur-md transition-colors">
      <div className="container mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Left: Brand */}
        <div className="flex items-center gap-8">
          <Link
            href="/"
            className="flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg py-1 px-1.5 -ml-1.5"
          >
            <Image
              src="/esumbong-logo.png"
              alt="eSUMBONG"
              width={96}
              height={94}
              priority
              className="h-10 w-auto transition-transform group-hover:scale-105 dark:hidden"
            />
            <Image
              src="/esumbong-logo-reverse.png"
              alt=""
              aria-hidden
              width={96}
              height={94}
              priority
              className="hidden h-10 w-auto transition-transform group-hover:scale-105 dark:block"
            />
          </Link>

          {/* Desktop Center: Navigation Links */}
          <nav className="hidden md:flex items-center gap-1">
            {defaultNavLinks.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium transition-colors",
                    active
                      ? "bg-primary/10 text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/60"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right Actions: Notifications, Theme Switcher, User Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Notification Bell Dropdown */}
          <div className="relative">
            <DropdownMenu open={notificationOpen} onOpenChange={setNotificationOpen}>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative h-9 w-9 text-muted-foreground hover:text-foreground"
                  aria-label="View notifications"
                >
                  <Bell className="h-5 w-5" />
                  <Badge className="absolute -top-1 -right-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-[10px] font-bold bg-destructive text-destructive-foreground border-2 border-background animate-in zoom-in-50">
                    3
                  </Badge>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="p-0 border-0 shadow-none bg-transparent">
                <NotificationPanel
                  notifications={mockNotifications}
                  onClose={() => setNotificationOpen(false)}
                />
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Theme Switcher */}
          <ThemeSwitcher />

          {/* User Profile Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                className="relative h-9 w-9 rounded-full p-0 border border-border/80 focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-8 w-8">
                  <AvatarImage src="" alt="Juan Dela Cruz" />
                  <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                    JD
                  </AvatarFallback>
                </Avatar>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 mt-1">
              <DropdownMenuLabel className="font-normal p-3">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-semibold text-foreground">Juan Dela Cruz</p>
                  <p className="text-xs text-muted-foreground truncate">
                    juan.delacruz@civiclink.ai
                  </p>
                  <div className="pt-1">
                    <Badge variant="outline" className="text-[10px] uppercase font-bold text-primary border-primary/30 bg-primary/5">
                      {roleLabel}
                    </Badge>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <Link href="/dashboard" className="cursor-pointer flex items-center gap-2">
                  <LayoutDashboard className="h-4 w-4 text-muted-foreground" />
                  <span>Dashboard</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/reports/submit" className="cursor-pointer flex items-center gap-2">
                  <FilePlus className="h-4 w-4 text-muted-foreground" />
                  <span>Submit Incident</span>
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link href="/reports" className="cursor-pointer flex items-center gap-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span>My Reports</span>
                </Link>
              </DropdownMenuItem>
              {role !== "citizen" && (
                <DropdownMenuItem asChild>
                  <Link href="/government" className="cursor-pointer flex items-center gap-2">
                    <Building className="h-4 w-4 text-muted-foreground" />
                    <span>{role === "admin" ? "Admin Portal" : "Barangay Portal"}</span>
                  </Link>
                </DropdownMenuItem>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem asChild>
                <LogoutButton
                  variant="ghost"
                  className="w-full cursor-pointer justify-start gap-2 text-destructive focus:text-destructive"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Log out</span>
                </LogoutButton>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Mobile Menu Button */}
          <Button
            variant="ghost"
            size="icon"
            className="md:hidden h-9 w-9 text-muted-foreground"
            onClick={() => {
              if (onMenuToggle) {
                onMenuToggle();
              }
              setMobileMenuOpen(!mobileMenuOpen);
            }}
            aria-label="Toggle navigation menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>
      </div>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-border/60 bg-background/95 backdrop-blur-lg px-4 pt-3 pb-6 space-y-1 animate-in slide-in-from-top-4 duration-200">
          {defaultNavLinks.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                )}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}
          {role !== "citizen" && (
            <Link
              href="/government"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted"
            >
              <Building className="h-4 w-4" />
              <span>{role === "admin" ? "Admin Portal" : "Barangay Portal"}</span>
            </Link>
          )}
          <div className="pt-2 border-t border-border/50">
            <Link
              href="/reports/submit"
              onClick={() => setMobileMenuOpen(false)}
              className="flex items-center justify-center gap-2 w-full py-2.5 rounded-lg text-sm font-bold bg-primary text-primary-foreground shadow-sm"
            >
              <FilePlus className="h-4 w-4" />
              <span>Submit Report</span>
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
