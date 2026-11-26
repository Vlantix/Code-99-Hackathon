"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCheck,
  CheckCircle2,
  RefreshCw,
  UserCheck,
  MessageSquare,
  Megaphone,
  AlertCircle,
  Bell,
  ArrowRight,
} from "lucide-react";
import { Notification } from "@/lib/types";
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { RelativeTime } from "@/components/relative-time";
import { cn } from "@/lib/utils";

interface NotificationPanelProps {
  notifications: Notification[];
  className?: string;
  onClose?: () => void;
}

const notificationIcons: Record<
  Notification["type"],
  {
    icon: React.ComponentType<{ className?: string }>;
    colorClass: string;
  }
> = {
  status_update: {
    icon: RefreshCw,
    colorClass: "bg-blue-100 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400",
  },
  assignment: {
    icon: UserCheck,
    colorClass: "bg-purple-100 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400",
  },
  comment: {
    icon: MessageSquare,
    colorClass: "bg-emerald-100 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
  },
  announcement: {
    icon: Megaphone,
    colorClass: "bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
  },
  duplicate_detected: {
    icon: AlertCircle,
    colorClass: "bg-red-100 text-red-600 dark:bg-red-950/60 dark:text-red-400",
  },
};

export function NotificationPanel({
  notifications: initialNotifications,
  className,
  onClose,
}: NotificationPanelProps) {
  const [notifications, setNotifications] = useState<Notification[]>(
    initialNotifications || []
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleMarkAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, isRead: true }))
    );
  };

  const handleMarkAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
    );
  };

  return (
    <Card
      className={cn(
        "w-full max-w-sm sm:max-w-md bg-popover text-popover-foreground shadow-2xl border-border/80 overflow-hidden flex flex-col",
        className
      )}
    >
      <CardHeader className="p-4 pb-3 border-b border-border/60 flex flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <CardTitle className="text-sm font-bold flex items-center gap-2">
            <Bell className="h-4 w-4 text-primary" />
            <span>Notifications</span>
          </CardTitle>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground">
              {unreadCount} new
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAllAsRead}
            className="h-7 text-xs text-muted-foreground hover:text-foreground px-2 gap-1"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </Button>
        )}
      </CardHeader>

      <CardContent className="p-0 max-h-80 overflow-y-auto divide-y divide-border/40">
        {notifications.length === 0 ? (
          <div className="p-8 text-center text-muted-foreground text-xs flex flex-col items-center gap-2">
            <CheckCircle2 className="h-8 w-8 text-muted-foreground/40" />
            <p className="font-medium text-foreground">You are all caught up!</p>
            <p>No notifications to display right now.</p>
          </div>
        ) : (
          notifications.map((item) => {
            const config =
              notificationIcons[item.type] || notificationIcons.status_update;
            const Icon = config.icon;

            return (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                aria-pressed={item.isRead}
                onClick={() => handleMarkAsRead(item.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    handleMarkAsRead(item.id);
                  }
                }}
                className={cn(
                  "p-3.5 flex items-start gap-3 transition-colors cursor-pointer hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
                  !item.isRead && "bg-primary/[0.04] dark:bg-primary/[0.08]"
                )}
              >
                <div
                  className={cn(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg mt-0.5",
                    config.colorClass
                  )}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <p
                      className={cn(
                        "text-xs leading-snug line-clamp-1",
                        item.isRead
                          ? "text-foreground/90 font-medium"
                          : "text-foreground font-bold"
                      )}
                    >
                      {item.title}
                    </p>
                    <RelativeTime
                      date={item.createdAt}
                      className="text-[10px] text-muted-foreground shrink-0 whitespace-nowrap"
                    />
                  </div>

                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {item.message}
                  </p>

                  {item.relatedComplaintId && (
                    <Link
                      href={`/reports/${item.relatedComplaintId}`}
                      onClick={onClose}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline pt-0.5"
                    >
                      <span>View Report #{item.relatedComplaintId}</span>
                      <ArrowRight className="h-3 w-3" />
                    </Link>
                  )}
                </div>

                {!item.isRead && (
                  <span
                    className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1.5"
                    aria-label="Unread notification"
                  />
                )}
              </div>
            );
          })
        )}
      </CardContent>

      <CardFooter className="p-2.5 border-t border-border/60 bg-muted/20 flex justify-center">
        <Link
          href="/notifications"
          onClick={onClose}
          className="text-xs font-medium text-primary hover:text-primary/80 transition-colors py-1 flex items-center gap-1"
        >
          <span>View all notifications</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </CardFooter>
    </Card>
  );
}
