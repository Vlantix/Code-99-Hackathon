import React from "react";
import {
  Sparkles,
  Building2,
  AlertTriangle,
  Tag,
  CheckCircle2,
} from "lucide-react";
import { Complaint } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { PriorityBadge } from "@/components/priority-badge";
import { CategoryIcon, categoryConfig } from "@/components/category-icon";
import { cn } from "@/lib/utils";

interface AIAnalysisCardProps {
  analysis?: Complaint["aiAnalysis"];
  className?: string;
}

export function AIAnalysisCard({ analysis, className }: AIAnalysisCardProps) {
  if (!analysis) {
    return (
      <Card className={cn("border border-dashed border-border/80 bg-muted/20", className)}>
        <CardContent className="p-6 text-center text-sm text-muted-foreground flex flex-col items-center gap-2">
          <Sparkles className="h-5 w-5 text-muted-foreground/60" />
          <span>No AI analysis available for this report.</span>
        </CardContent>
      </Card>
    );
  }

  // Normalize confidence to 0 - 100 percentage
  const confidencePercent = Math.round(
    analysis.confidence <= 1 ? analysis.confidence * 100 : analysis.confidence
  );

  const categoryLabel =
    categoryConfig[analysis.suggestedCategory]?.label ||
    analysis.suggestedCategory;

  return (
    <div
      className={cn(
        "rounded-xl p-[1px] bg-gradient-to-r from-civic-navy via-civic-action to-civic-action/70 shadow-sm",
        className
      )}
    >
      <Card className="rounded-[11px] border-0 bg-card text-card-foreground">
        <CardHeader className="pb-3 border-b border-border/60">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base font-semibold flex items-center gap-2 text-foreground">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-civic-action/10 text-civic-action">
                <Sparkles className="h-4 w-4" />
              </span>
              <span>AI Analysis</span>
            </CardTitle>
            <Badge
              variant="outline"
              className="text-xs font-bold bg-civic-warning/10 text-amber-900 border-civic-warning/30 dark:text-amber-300"
            >
              <AlertTriangle className="mr-1 h-3 w-3" />
              Needs Manual Review ({confidencePercent}%)
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="p-5 space-y-4 text-sm">
          {/* Duplicate Alert */}
          {analysis.duplicateOf && (
            <div className="flex items-start gap-3 p-3 rounded-lg bg-amber-500/10 border border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="text-xs space-y-0.5">
                <p className="font-semibold">Potential Duplicate Detected</p>
                <p className="text-amber-800 dark:text-amber-300">
                  This report may be a duplicate of ticket{" "}
                  <span className="font-mono font-bold underline">
                    #{analysis.duplicateOf}
                  </span>
                  .
                </p>
              </div>
            </div>
          )}

          {/* Grid of Key Suggestions */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* Suggested Category */}
            <div className="p-3 rounded-lg border border-border/70 bg-muted/30 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Tag className="h-3.5 w-3.5" />
                <span>Suggested Category</span>
              </div>
              <div className="flex items-center gap-2">
                <CategoryIcon category={analysis.suggestedCategory} size={16} />
                <span className="font-semibold text-foreground">
                  {categoryLabel}
                </span>
              </div>
            </div>

            {/* Suggested Priority */}
            <div className="p-3 rounded-lg border border-border/70 bg-muted/30 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Suggested Priority</span>
              </div>
              <div>
                <PriorityBadge priority={analysis.suggestedPriority} />
              </div>
            </div>
          </div>

          {/* Suggested Department */}
          <div className="p-3 rounded-lg border border-border/70 bg-muted/30 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              <span>Assigned Department:</span>
            </div>
            <span className="font-semibold text-foreground text-xs sm:text-sm">
              {analysis.suggestedDepartment || "General Municipal Services"}
            </span>
          </div>

          {/* Image Analysis */}
          {analysis.imageAnalysis && (
            <div className="space-y-1.5 p-3 rounded-lg bg-civic-action/5 border border-civic-action/20">
              <p className="text-xs font-semibold text-civic-navy dark:text-civic-navy">
                Image Inspection Details
              </p>
              <p className="text-xs text-muted-foreground leading-relaxed">
                {analysis.imageAnalysis}
              </p>
            </div>
          )}

          {/* Overall Confidence Progress Bar */}
          <div className="space-y-1.5 pt-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Overall AI Confidence Score</span>
              <span className="font-semibold text-foreground">
                {confidencePercent}%
              </span>
            </div>
            <Progress
              value={confidencePercent}
              className="h-2 bg-muted overflow-hidden"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
