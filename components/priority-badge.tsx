import React from "react";
import { AlertTriangle, ArrowUp, Minus, ArrowDown } from "lucide-react";
import { PriorityLevel } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface PriorityBadgeProps {
  priority: PriorityLevel;
  className?: string;
}

const priorityConfig: Record<
  PriorityLevel,
  {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    className: string;
  }
> = {
  critical: {
    label: "Critical",
    icon: AlertTriangle,
    className:
      "bg-red-100 text-red-800 border-red-300 font-bold dark:bg-red-950/60 dark:text-red-200 dark:border-red-900",
  },
  high: {
    label: "High",
    icon: ArrowUp,
    className:
      "bg-amber-100 text-amber-900 border-amber-300 font-bold dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-900",
  },
  normal: {
    label: "Routine",
    icon: Minus,
    className:
      "bg-blue-100 text-blue-800 border-blue-300 font-semibold dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-900",
  },
  low: {
    label: "Low",
    icon: ArrowDown,
    className:
      "bg-emerald-100 text-emerald-800 border-emerald-300 font-semibold dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-900",
  },
};

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const config = priorityConfig[priority] || priorityConfig.normal;
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={cn(
        "inline-flex items-center gap-1 px-2 py-0.5 text-xs transition-colors shadow-none",
        config.className,
        className
      )}
    >
      <Icon className="h-3 w-3 shrink-0" />
      <span>{config.label}</span>
    </Badge>
  );
}
