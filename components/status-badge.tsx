import React from "react";
import { ComplaintStatus } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface StatusBadgeProps {
  status: ComplaintStatus;
  className?: string;
}

interface StatusConfig {
  label: string;
  dotColor: string;
  badgeStyle: string;
}

const statusConfig: Record<ComplaintStatus, StatusConfig> = {
  pending: {
    label: "Pending",
    dotColor: "bg-gray-400 dark:bg-gray-500",
    badgeStyle:
      "bg-muted text-muted-foreground border-border",
  },
  in_review: {
    label: "In Review",
    dotColor: "bg-yellow-500 dark:bg-yellow-400",
    badgeStyle:
      "bg-civic-warning/10 text-amber-900 border-civic-warning/30 dark:text-amber-300",
  },
  assigned: {
    label: "Assigned",
    dotColor: "bg-purple-500 dark:bg-purple-400",
    badgeStyle:
      "bg-civic-action/10 text-civic-action border-civic-action/30",
  },
  in_progress: {
    label: "In Progress",
    dotColor: "bg-teal-500 dark:bg-teal-400",
    badgeStyle:
      "bg-civic-action/10 text-civic-action border-civic-action/30",
  },
  resolved: {
    label: "Resolved",
    dotColor: "bg-emerald-500 dark:bg-emerald-400",
    badgeStyle:
      "bg-civic-approved/10 text-emerald-800 border-civic-approved/30 dark:text-emerald-300",
  },
  closed: {
    label: "Closed",
    dotColor: "bg-slate-400 dark:bg-slate-500",
    badgeStyle:
      "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-900/50 dark:text-slate-300 dark:border-slate-800",
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status] || {
    label: status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
    dotColor: "bg-gray-400",
    badgeStyle: "bg-muted text-muted-foreground border-border",
  };

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium transition-colors shadow-none",
        config.badgeStyle,
        className
      )}
    >
      <span
        className={cn("h-2 w-2 rounded-full shrink-0", config.dotColor)}
        aria-hidden="true"
      />
      <span>{config.label}</span>
    </Badge>
  );
}
