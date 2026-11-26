import React from "react";
import Link from "next/link";
import {
  MapPin,
  ThumbsUp,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { Complaint, ComplaintCategory } from "@/lib/types";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { PriorityBadge } from "@/components/priority-badge";
import { StatusBadge } from "@/components/status-badge";
import { CategoryIcon } from "@/components/category-icon";
import { RelativeTime } from "@/components/relative-time";
import { cn } from "@/lib/utils";

interface ComplaintCardProps {
  complaint: Complaint;
  className?: string;
}

const categoryColors: Record<ComplaintCategory, string> = {
  electricity:
    "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400 border-yellow-200 dark:border-yellow-900/40",
  flooding:
    "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-900/40",
  illegal_logging:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900/40",
  water_supply:
    "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400 border-cyan-200 dark:border-cyan-900/40",
  road_damage:
    "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400 border-orange-200 dark:border-orange-900/40",
  waste_management:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400 border-amber-200 dark:border-amber-900/40",
  public_safety:
    "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400 border-red-200 dark:border-red-900/40",
  noise_complaint:
    "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-900/40",
  infrastructure:
    "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400 border-gray-200 dark:border-gray-800",
  other:
    "bg-slate-100 text-slate-800 dark:bg-slate-900/30 dark:text-slate-400 border-slate-200 dark:border-slate-800",
};

function formatCategoryName(category: ComplaintCategory): string {
  return category
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function getInitials(name: string): string {
  return name
    .split(" ")
    .map((n) => n[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function ComplaintCard({ complaint, className }: ComplaintCardProps) {
  const categoryColorClass =
    categoryColors[complaint.category] || categoryColors.other;

  const locationText = complaint.location.barangay
    ? `${complaint.location.barangay}, ${complaint.location.address}`
    : complaint.location.address;

  return (
    <Link
      href={`/reports/${complaint.id}`}
      className="block group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl"
    >
      <Card
        className={cn(
          "h-full transition-all duration-300 hover:shadow-lg hover:border-primary/40 bg-card border-border/80 flex flex-col justify-between overflow-hidden",
          className
        )}
      >
        <CardContent className="p-5 flex flex-col flex-1 gap-3.5">
          {/* Header Row: Badges & AI Tag */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Category Badge */}
              <Badge
                variant="outline"
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-medium border shadow-none",
                  categoryColorClass
                )}
              >
                <CategoryIcon category={complaint.category} size={13} />
                <span>{formatCategoryName(complaint.category)}</span>
              </Badge>

              {/* Priority Badge */}
              <PriorityBadge priority={complaint.priority} />

              {/* Status Badge */}
              <StatusBadge status={complaint.status} />
            </div>

            {/* AI Indicator */}
            {complaint.aiAnalysis && (
              <Badge
                variant="outline"
                className="inline-flex items-center gap-1 text-[11px] font-medium border-indigo-200 dark:border-indigo-900 bg-indigo-50/70 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300 shadow-none shrink-0"
              >
                <Sparkles className="h-3 w-3 text-indigo-500 animate-pulse" />
                <span>AI Analyzed</span>
              </Badge>
            )}
          </div>

          {/* Title & Description */}
          <div className="space-y-1.5 flex-1">
            <h3 className="font-semibold text-base leading-snug tracking-tight text-foreground group-hover:text-primary transition-colors line-clamp-1">
              {complaint.title}
            </h3>
            <p className="text-sm text-muted-foreground line-clamp-2 leading-relaxed">
              {complaint.description}
            </p>
          </div>

          {/* Location */}
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-primary/70" />
            <span className="truncate">{locationText}</span>
          </div>

          {/* Divider */}
          <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {/* Author info */}
            <div className="flex items-center gap-2 min-w-0">
              <Avatar className="h-6 w-6 shrink-0">
                <AvatarImage
                  src={complaint.author.avatar}
                  alt={complaint.author.name}
                />
                <AvatarFallback className="text-[10px]">
                  {getInitials(complaint.author.name)}
                </AvatarFallback>
              </Avatar>
              <span className="truncate font-medium text-foreground/80">
                {complaint.author.name}
              </span>
            </div>

            {/* Bottom Row Stats */}
            <div className="flex items-center gap-3 shrink-0">
              <span className="flex items-center gap-1 hover:text-foreground transition-colors">
                <ThumbsUp className="h-3.5 w-3.5" />
                <span>{complaint.upvotes}</span>
              </span>
              <span className="flex items-center gap-1 hover:text-foreground transition-colors">
                <MessageCircle className="h-3.5 w-3.5" />
                <span>{complaint.commentCount}</span>
              </span>
              <RelativeTime
                date={complaint.createdAt}
                className="text-[11px] text-muted-foreground/80"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
