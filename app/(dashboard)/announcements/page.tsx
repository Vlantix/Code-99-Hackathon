"use client";

import React, { useState, useMemo } from "react";
import {
  Megaphone,
  Plus,
  Search,
  Filter,
  AlertCircle,
  Info,
  AlertTriangle,
  Building,
  Calendar,
  User,
  Check,
  Send,
  Pin,
  ExternalLink,
} from "lucide-react";

import { Announcement, UserRole } from "@/lib/types";
import { mockAnnouncements } from "@/lib/mock-data";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const priorityStyles: Record<
  Announcement["priority"],
  {
    borderClass: string;
    badgeClass: string;
    icon: React.ComponentType<{ className?: string }>;
    label: string;
  }
> = {
  urgent: {
    borderClass: "border-l-4 border-l-red-500",
    badgeClass:
      "bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-900/60",
    icon: AlertCircle,
    label: "Urgent Advisory",
  },
  important: {
    borderClass: "border-l-4 border-l-amber-500",
    badgeClass:
      "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-900/60",
    icon: AlertTriangle,
    label: "Important Notice",
  },
  informational: {
    borderClass: "border-l-4 border-l-teal-500",
    badgeClass:
      "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 border-teal-200 dark:border-teal-900/60",
    icon: Info,
    label: "Informational",
  },
};

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] =
    useState<Announcement[]>(mockAnnouncements);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  // Filters
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Create Announcement Form State
  const [newTitle, setNewTitle] = useState("");
  const [newContent, setNewContent] = useState("");
  const [newPriority, setNewPriority] =
    useState<Announcement["priority"]>("important");
  const [newDepartment, setNewDepartment] = useState("");
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Filtered Announcements
  const filteredAnnouncements = useMemo(() => {
    return announcements.filter((item) => {
      const matchesPriority =
        priorityFilter === "all" || item.priority === priorityFilter;
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        item.department.toLowerCase().includes(q) ||
        item.author.name.toLowerCase().includes(q);

      return matchesPriority && matchesSearch;
    });
  }, [announcements, priorityFilter, searchQuery]);

  // Handle Publish Announcement
  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newContent.trim() || !newDepartment.trim()) return;

    const createdItem: Announcement = {
      id: `ann-${Date.now()}`,
      title: newTitle.trim(),
      content: newContent.trim(),
      department: newDepartment.trim(),
      priority: newPriority,
      author: {
        id: "gov-curr",
        name: "Official Administration Desk",
        role: "barangay_official" as UserRole,
      },
      createdAt: new Date().toISOString(),
    };

    setAnnouncements((prev) => [createdItem, ...prev]);

    // Reset Form & Dialog
    setNewTitle("");
    setNewContent("");
    setNewPriority("important");
    setNewDepartment("");
    setIsDialogOpen(false);

    // Toast
    setSuccessToast(`Announcement "${createdItem.title}" has been published!`);
    setTimeout(() => {
      setSuccessToast(null);
    }, 4500);
  };

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 py-5 sm:px-6">
      {/* Header with Title and Create Button */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[20px] font-extrabold tracking-tight text-slate-900">
              Official Announcements
            </h1>
            <Badge
              variant="outline"
              className="bg-primary/10 text-primary border-primary/20 text-xs px-2.5 py-0.5"
            >
              Public Broadcast
            </Badge>
          </div>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            Verified municipal bulletins, emergency advisories, and infrastructure notices.
          </p>
        </div>

        <div>
          <Button
            onClick={() => setIsDialogOpen(true)}
            className="gap-2 font-semibold shadow-sm"
          >
            <Plus className="h-4 w-4" />
            <span>Create Announcement</span>
          </Button>
        </div>
      </div>

      {/* Success Notification Banner */}
      {successToast && (
        <div className="p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2 animate-fade-in shadow-sm">
          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{successToast}</span>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between bg-card p-4 rounded-xl border shadow-sm">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search announcements by title, content, or department..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 h-9 text-sm"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="w-full sm:w-48">
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="text-xs h-9"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent Only</option>
              <option value="important">Important Only</option>
              <option value="informational">Informational Only</option>
            </Select>
          </div>

          {(searchQuery || priorityFilter !== "all") && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchQuery("");
                setPriorityFilter("all");
              }}
              className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
            >
              Reset
            </Button>
          )}
        </div>
      </div>

      {/* Announcements List */}
      <div className="space-y-4">
        {filteredAnnouncements.length === 0 ? (
          <Card className="p-12 text-center text-muted-foreground shadow-sm">
            <div className="flex flex-col items-center justify-center gap-2">
              <Megaphone className="h-8 w-8 text-muted-foreground/60" />
              <p className="text-base font-semibold text-foreground">
                No announcements found
              </p>
              <p className="text-xs">
                No notices match your current filters or search query.
              </p>
            </div>
          </Card>
        ) : (
          filteredAnnouncements.map((ann) => {
            const style = priorityStyles[ann.priority];
            const PriorityIcon = style.icon;
            const dateStr = new Date(ann.createdAt).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "numeric",
              minute: "2-digit",
            });

            return (
              <Card
                key={ann.id}
                className={cn(
                  "transition-all duration-200 hover:shadow-md bg-card overflow-hidden",
                  style.borderClass
                )}
              >
                <CardContent className="p-5 sm:p-6 space-y-4">
                  {/* Top Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn(
                          "inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold shadow-none",
                          style.badgeClass
                        )}
                      >
                        <PriorityIcon className="h-3 w-3 shrink-0" />
                        <span>{style.label}</span>
                      </Badge>

                      <Badge
                        variant="secondary"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground bg-muted"
                      >
                        <Building className="h-3 w-3 text-muted-foreground" />
                        <span>{ann.department}</span>
                      </Badge>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5" />
                      <span>{dateStr}</span>
                    </div>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg sm:text-xl font-bold text-foreground tracking-tight">
                    {ann.title}
                  </h3>

                  {/* Content */}
                  <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
                    {ann.content}
                  </p>

                  {/* Footer / Author Row */}
                  <div className="pt-3 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center font-bold text-[10px]">
                        {ann.author.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")
                          .slice(0, 2)}
                      </div>
                      <span className="font-medium text-foreground">
                        {ann.author.name}
                      </span>
                      <span className="text-[11px] px-1.5 py-0.2 rounded bg-muted">
                        Official {ann.author.role}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px]">
                        ID: {ann.id}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Dialog for Creating Announcement */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Megaphone className="h-5 w-5 text-primary" />
              <span>Create Official Announcement</span>
            </DialogTitle>
            <DialogDescription>
              Draft and publish a civic bulletin visible to all residents across the municipal network.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handlePublish} className="space-y-4 mt-2">
            {/* Title Input */}
            <div className="space-y-1.5">
              <Label htmlFor="title" className="text-xs font-semibold">
                Announcement Title <span className="text-destructive">*</span>
              </Label>
              <Input
                id="title"
                placeholder="e.g. Scheduled Water Distribution Maintenance"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                required
                className="text-sm"
              />
            </div>

            {/* Department Input */}
            <div className="space-y-1.5">
              <Label htmlFor="department" className="text-xs font-semibold">
                Issuing Department <span className="text-destructive">*</span>
              </Label>
              <Input
                id="department"
                placeholder="e.g. Manila Water / City Disaster Risk Reduction"
                value={newDepartment}
                onChange={(e) => setNewDepartment(e.target.value)}
                required
                className="text-sm"
              />
            </div>

            {/* Priority Select */}
            <div className="space-y-1.5">
              <Label htmlFor="priority" className="text-xs font-semibold">
                Advisory Urgency Level
              </Label>
              <Select
                id="priority"
                value={newPriority}
                onChange={(e) =>
                  setNewPriority(e.target.value as Announcement["priority"])
                }
                className="text-sm"
              >
                <option value="urgent">Urgent (Immediate evacuation / disaster alert)</option>
                <option value="important">Important (Scheduled maintenance / traffic notice)</option>
                <option value="informational">Informational (General public education & updates)</option>
              </Select>
            </div>

            {/* Content Textarea */}
            <div className="space-y-1.5">
              <Label htmlFor="content" className="text-xs font-semibold">
                Announcement Content <span className="text-destructive">*</span>
              </Label>
              <Textarea
                id="content"
                placeholder="Provide clear, actionable details including dates, affected barangays, safety recommendations, and helpline contacts..."
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                required
                className="min-h-[120px] text-sm"
              />
            </div>

            <DialogFooter className="gap-2 sm:gap-0 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={
                  !newTitle.trim() || !newContent.trim() || !newDepartment.trim()
                }
                className="gap-1.5 font-semibold"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Publish</span>
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
