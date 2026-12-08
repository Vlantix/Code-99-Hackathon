"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import {
  Bell,
  RefreshCw,
  UserCheck,
  MessageCircle,
  Megaphone,
  Copy,
  CheckCheck,
  ArrowRight,
  Clock,
} from "lucide-react";

import { Notification } from "@/lib/types";
import { mockNotifications } from "@/lib/mock-data";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { RelativeTime } from "@/components/relative-time";
import { cn } from "@/lib/utils";

const typeConfig: Record<
  Notification["type"],
  {
    icon: React.ComponentType<{ className?: string }>;
    bgClass: string;
    textClass: string;
    label: string;
  }
> = {
  status_update: {
    icon: RefreshCw,
    bgClass: "bg-blue-500/10 dark:bg-blue-500/20",
    textClass: "text-blue-600 dark:text-blue-400",
    label: "Status Update",
  },
  assignment: {
    icon: UserCheck,
    bgClass: "bg-purple-500/10 dark:bg-purple-500/20",
    textClass: "text-purple-600 dark:text-purple-400",
    label: "Assignment",
  },
  comment: {
    icon: MessageCircle,
    bgClass: "bg-blue-500/10 dark:bg-blue-500/20",
    textClass: "text-blue-600 dark:text-blue-400",
    label: "Official Comment",
  },
  announcement: {
    icon: Megaphone,
    bgClass: "bg-amber-500/10 dark:bg-amber-500/20",
    textClass: "text-amber-600 dark:text-amber-400",
    label: "Public Advisory",
  },
  duplicate_detected: {
    icon: Copy,
    bgClass: "bg-orange-500/10 dark:bg-orange-500/20",
    textClass: "text-orange-600 dark:text-orange-400",
    label: "Duplicate Merged",
  },
};

export default function NotificationsPage() {
  const [notifications, setNotifications] =
    useState<Notification[]>(mockNotifications);
  const [activeTab, setActiveTab] = useState<string>("all");

  // Unread count
  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  // Mark all as read
  const handleMarkAllAsRead = () => {
    setNotifications((prev) =>
      prev.map((item) => ({ ...item, isRead: true }))
    );
  };

  // Toggle single notification read state
  const handleToggleRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, isRead: !item.isRead } : item
      )
    );
  };

  // Filter based on active tab
  const filteredNotifications = useMemo(() => {
    switch (activeTab) {
      case "unread":
        return notifications.filter((n) => !n.isRead);
      case "status_updates":
        return notifications.filter((n) => n.type === "status_update");
      case "assignments":
        return notifications.filter((n) => n.type === "assignment");
      case "comments":
        return notifications.filter((n) => n.type === "comment");
      case "all":
      default:
        return notifications;
    }
  }, [notifications, activeTab]);

  // Group notifications into Unread and Earlier
  const unreadList = useMemo(
    () => filteredNotifications.filter((n) => !n.isRead),
    [filteredNotifications]
  );
  const readList = useMemo(
    () => filteredNotifications.filter((n) => n.isRead),
    [filteredNotifications]
  );

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-[20px] font-extrabold tracking-tight text-slate-900">
              Notifications
            </h1>
            {unreadCount > 0 ? (
              <Badge
                variant="destructive"
                className="font-mono text-xs px-2.5 py-0.5 rounded-full animate-pulse shadow-sm"
              >
                {unreadCount} unread
              </Badge>
            ) : (
              <Badge
                variant="outline"
                className="text-xs bg-muted text-muted-foreground"
              >
                All caught up
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            Incident dispatches, triage updates, and official communications.
          </p>
        </div>

        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleMarkAllAsRead}
            disabled={unreadCount === 0}
            className="gap-2 text-xs font-semibold"
          >
            <CheckCheck className="h-4 w-4" />
            <span>Mark All as Read</span>
          </Button>
        </div>
      </div>

      {/* Filter Tabs */}
      <Tabs
        defaultValue="all"
        value={activeTab}
        onValueChange={setActiveTab}
        className="space-y-6"
      >
        {/* Keep filters in one scrollable row on phones so labels stay intact. */}
        <TabsList className="-mx-4 flex h-auto w-[calc(100%+2rem)] max-w-[calc(100%+2rem)] items-center justify-start gap-1 overflow-x-auto rounded-none bg-muted/80 px-4 py-1 sm:mx-0 sm:w-auto sm:max-w-full sm:rounded-lg sm:px-1 [&>*]:shrink-0 [&>*]:whitespace-nowrap">
          <TabsTrigger value="all" className="text-xs font-semibold">
            All ({notifications.length})
          </TabsTrigger>
          <TabsTrigger value="unread" className="text-xs font-semibold">
            Unread ({unreadCount})
          </TabsTrigger>
          <TabsTrigger value="status_updates" className="text-xs font-semibold">
            Status Updates
          </TabsTrigger>
          <TabsTrigger value="assignments" className="text-xs font-semibold">
            Assignments
          </TabsTrigger>
          <TabsTrigger value="comments" className="text-xs font-semibold">
            Comments
          </TabsTrigger>
        </TabsList>

        <TabsContent value={activeTab} className="space-y-6 mt-4">
          {filteredNotifications.length === 0 ? (
            <Card className="p-12 text-center text-muted-foreground shadow-sm">
              <div className="flex flex-col items-center justify-center gap-2">
                <Bell className="h-8 w-8 text-muted-foreground/50" />
                <p className="text-base font-semibold text-foreground">
                  No notifications found
                </p>
                <p className="text-xs">
                  There are no notifications matching your selected filter.
                </p>
              </div>
            </Card>
          ) : (
            <div className="space-y-6">
              {/* Unread Section */}
              {unreadList.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <span className="h-2 w-2 rounded-full bg-blue-500 animate-ping" />
                    <span>New Notifications ({unreadList.length})</span>
                  </div>

                  <div className="divide-y divide-border border rounded-xl overflow-hidden bg-card shadow-sm">
                    {unreadList.map((item) => (
                      <NotificationItem
                        key={item.id}
                        item={item}
                        onToggleRead={() => handleToggleRead(item.id)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* Read / Earlier Section */}
              {readList.length > 0 && (
                <div className="space-y-3">
                  <div className="px-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    <span>
                      {unreadList.length > 0 ? "Earlier Activity" : "All Notifications"}
                    </span>
                  </div>

                  <div className="divide-y divide-border border rounded-xl overflow-hidden bg-card shadow-sm">
                    {readList.map((item) => (
                      <NotificationItem
                        key={item.id}
                        item={item}
                        onToggleRead={() => handleToggleRead(item.id)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface NotificationItemProps {
  item: Notification;
  onToggleRead: () => void;
}

function NotificationItem({ item, onToggleRead }: NotificationItemProps) {
  const config = typeConfig[item.type] || typeConfig.status_update;
  const Icon = config.icon;

  return (
    <div
      onClick={onToggleRead}
      className={cn(
        "p-4 sm:p-5 flex items-start gap-4 transition-colors cursor-pointer group",
        item.isRead
          ? "bg-card hover:bg-muted/40 opacity-80 hover:opacity-100"
          : "bg-primary/5 dark:bg-primary/10 hover:bg-primary/10 dark:hover:bg-primary/15 border-l-4 border-l-primary"
      )}
    >
      {/* Type Icon */}
      <div
        className={cn(
          "h-10 w-10 shrink-0 rounded-xl flex items-center justify-center transition-transform group-hover:scale-105",
          config.bgClass,
          config.textClass
        )}
      >
        <Icon className="h-5 w-5" />
      </div>

      {/* Body */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <h4
              className={cn(
                "text-sm text-foreground",
                item.isRead ? "font-medium" : "font-bold text-foreground"
              )}
            >
              {item.title}
            </h4>
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] px-1.5 py-0 border-0",
                config.bgClass,
                config.textClass
              )}
            >
              {config.label}
            </Badge>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs text-muted-foreground whitespace-nowrap flex items-center gap-1">
              <Clock className="h-3 w-3" />
              <RelativeTime date={item.createdAt} />
            </span>

            {/* Unread indicator dot */}
            {!item.isRead && (
              <span
                className="h-2.5 w-2.5 rounded-full bg-blue-600 dark:bg-blue-400 ring-2 ring-background shrink-0"
                title="Unread"
              />
            )}
          </div>
        </div>

        <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
          {item.message}
        </p>

        {/* Optional quick link if related to a ticket */}
        {item.relatedComplaintId && (
          <div className="pt-1 flex items-center gap-3">
            <Link
              href={`/reports/${item.relatedComplaintId}`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
            >
              <span>Review Ticket #{item.relatedComplaintId}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
