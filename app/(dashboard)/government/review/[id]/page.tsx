"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  Sparkles,
  MapPin,
  Calendar,
  Clock,
  User,
  Shield,
  Send,
  CheckCircle2,
  AlertTriangle,
  Building2,
  FileText,
  MessageSquare,
  Check,
  Tag,
  Share2,
  ExternalLink,
  ImageIcon,
  History,
  CheckSquare,
} from "lucide-react";

import { Complaint, ComplaintStatus, PriorityLevel, ComplaintCategory } from "@/lib/types";
import { mockComplaints } from "@/lib/mock-data";
import { createClient } from "@/lib/supabase/client";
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
import { Textarea } from "@/components/ui/textarea";
import { Select } from "@/components/ui/select";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";

import { PriorityBadge } from "@/components/priority-badge";
import { StatusBadge } from "@/components/status-badge";
import { CategoryIcon, categoryConfig } from "@/components/category-icon";
import { cn } from "@/lib/utils";

interface TimelineEntry {
  id: string;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  isAi?: boolean;
}

interface CitizenUpdate {
  id: string;
  message: string;
  timestamp: string;
  sender: string;
  type: string;
}

interface InternalNote {
  id: string;
  note: string;
  author: string;
  timestamp: string;
}

export default function GovernmentReviewPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  // Sample dashboard records are not persisted in Supabase yet. Never present
  // an unrelated sample as if it were the requested report.
  const requestedComplaint = mockComplaints.find((c) => c.id === id);
  const initialComplaint = requestedComplaint ?? mockComplaints[0];
  const isUnknownReport = !requestedComplaint;

  const [complaint, setComplaint] = useState<Complaint>(initialComplaint);
  const [checkedReportId, setCheckedReportId] = useState<string | null>(null);
  const [canReviewReport, setCanReviewReport] = useState(false);
  const [scopeError, setScopeError] = useState<string | null>(null);
  const [currentStatus, setCurrentStatus] = useState<ComplaintStatus>(
    initialComplaint.status
  );
  const [currentDepartment, setCurrentDepartment] = useState<string>(
    initialComplaint.assignedDepartment ||
      "Department of Public Works and Highways (DPWH)"
  );
  const [assignedOfficer, setAssignedOfficer] = useState<string>(
    initialComplaint.assignedTo || "Official Reviewer"
  );

  // Verification Checklist State
  const [checklist, setChecklist] = useState({
    locationVerified: true,
    categoryConfirmed: Boolean(initialComplaint.aiAnalysis?.suggestedCategory),
    priorityAssessed: true,
    departmentAssigned: Boolean(initialComplaint.assignedDepartment),
    responseInitiated: initialComplaint.status !== "pending",
  });

  // Communication Panel State
  const [citizenUpdateText, setCitizenUpdateText] = useState("");
  const [updateType, setUpdateType] = useState("Progress Update");
  const [citizenUpdates, setCitizenUpdates] = useState<CitizenUpdate[]>([
    {
      id: "cu-1",
      message: `Official notice: This report has been acknowledged by ${
        initialComplaint.assignedDepartment || "the local municipal council"
      }. An assessment team has been scheduled.`,
      timestamp: initialComplaint.createdAt,
      sender: "Municipal Command Center",
      type: "Initial Acknowledgment",
    },
  ]);

  // Internal Notes State
  const [internalNoteText, setInternalNoteText] = useState("");
  const [internalNotes, setInternalNotes] = useState<InternalNote[]>([
    {
      id: "in-1",
      note: "Cross-checked with GIS spatial layer. Priority confirmed based on proximity to high-density pedestrian zone.",
      author: "Engr. Sarah Cruz (Triage Officer)",
      timestamp: "10 mins after submission",
    },
  ]);

  // Timeline entries
  const [timeline, setTimeline] = useState<TimelineEntry[]>([
    {
      id: "t-1",
      title: "Citizen Report Submitted",
      description: `Report filed by ${initialComplaint.author.name} via CIVICLINK Mobile Portal.`,
      timestamp: new Date(initialComplaint.createdAt).toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      }),
      actor: initialComplaint.author.name,
    },
    {
      id: "t-2",
      title: `AI Categorized as ${initialComplaint.aiAnalysis?.suggestedCategory || initialComplaint.category}`,
      description: `Automated vision & NLP pipeline assigned urgency: ${initialComplaint.priority.toUpperCase()} (${Math.round(
        (initialComplaint.aiAnalysis?.confidence ?? 0.95) * 100
      )}% confidence).`,
      timestamp: "AI Auto-Triage (+2s)",
      actor: "CIVICLINK AI Neural Engine",
      isAi: true,
    },
    {
      id: "t-3",
      title: `Department Routing: ${initialComplaint.assignedDepartment || "Pending Routing"}`,
      description: "Auto-dispatched to jurisdictional engineering and maintenance command.",
      timestamp: "Dispatch Routing (+1m)",
      actor: "Operations System",
    },
  ]);

  const [aiAccepted, setAiAccepted] = useState(false);
  const [actionSuccessNotice, setActionSuccessNotice] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const checkReportScope = async () => {
      try {
        setScopeError(null);
        const supabase = createClient();
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError) throw authError;
        if (!user || !requestedComplaint) {
          if (active) setCanReviewReport(false);
          return;
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("role, barangay_id")
          .eq("id", user.id)
          .single();

        if (profileError) throw profileError;

        if (profile.role === "admin") {
          if (active) setCanReviewReport(true);
          return;
        }

        if (profile.role !== "barangay_official" || !profile.barangay_id) {
          if (active) setCanReviewReport(false);
          return;
        }

        const { data: barangay, error: barangayError } = await supabase
          .from("barangays")
          .select("name, city")
          .eq("id", profile.barangay_id)
          .single();

        if (barangayError) throw barangayError;

        const normalizeBarangay = (name: string) =>
          name
            .toLowerCase()
            .split(",")
            .map((part) =>
              part
                .trim()
                .replace(/^(barangay|brgy\.?)\s*/, ""),
            )
            .join(",");
        const reportBarangay = requestedComplaint.location.barangay;
        const assignedBarangay = barangay.city
          ? `${barangay.name}, ${barangay.city}`
          : barangay.name;

        if (active) {
          setCanReviewReport(
            reportBarangay !== undefined &&
              normalizeBarangay(reportBarangay) === normalizeBarangay(assignedBarangay),
          );
        }
      } catch (error: unknown) {
        console.error("Could not verify report review access:", error);
        if (active) {
          setCanReviewReport(false);
          setScopeError("Could not verify access to this report. Please try again.");
        }
      } finally {
        if (active) setCheckedReportId(id);
      }
    };

    void checkReportScope();

    return () => {
      active = false;
    };
  }, [id, requestedComplaint]);

  // Calculate completed checklist percentage
  const checklistItems = Object.values(checklist);
  const completedCount = checklistItems.filter(Boolean).length;
  const checklistPercent = Math.round((completedCount / checklistItems.length) * 100);

  if (checkedReportId !== id) {
    return <p className="p-8 text-sm text-muted-foreground">Verifying report access...</p>;
  }

  if (scopeError || !canReviewReport || !requestedComplaint) {
    return (
      <div className="mx-auto max-w-xl space-y-4 p-8 text-center">
        <p role="alert" className="text-sm text-destructive">
          {scopeError ?? "You do not have access to review this report."}
        </p>
        <Button asChild variant="outline">
          <Link href="/government">Return to your report queue</Link>
        </Button>
      </div>
    );
  }

  // Accept AI Suggestion Handler
  const handleAcceptAi = () => {
    if (!complaint.aiAnalysis) return;

    const { suggestedCategory, suggestedPriority, suggestedDepartment } =
      complaint.aiAnalysis;

    setComplaint((prev) => ({
      ...prev,
      category: suggestedCategory,
      priority: suggestedPriority,
      assignedDepartment: suggestedDepartment || prev.assignedDepartment,
    }));

    if (suggestedDepartment) {
      setCurrentDepartment(suggestedDepartment);
    }

    setChecklist((prev) => ({
      ...prev,
      categoryConfirmed: true,
      priorityAssessed: true,
      departmentAssigned: true,
    }));

    setTimeline((prev) => [
      {
        id: `t-${Date.now()}`,
        title: "AI Recommendations Accepted",
        description: `Official accepted AI recommended category (${suggestedCategory}) and department (${suggestedDepartment}).`,
        timestamp: "Just now",
        actor: "Government Official",
      },
      ...prev,
    ]);

    setAiAccepted(true);
    setActionSuccessNotice("AI recommendations successfully accepted and applied!");
    setTimeout(() => setActionSuccessNotice(null), 4000);
  };

  // Status Update Handler
  const handleStatusChange = (newStatus: ComplaintStatus) => {
    setCurrentStatus(newStatus);
    setComplaint((prev) => ({
      ...prev,
      status: newStatus,
      updatedAt: new Date().toISOString(),
    }));

    setTimeline((prev) => [
      {
        id: `t-${Date.now()}`,
        title: `Status Changed to ${newStatus.replace(/_/g, " ").toUpperCase()}`,
        description: `Official review updated status. Notification queued for citizen.`,
        timestamp: "Just now",
        actor: "Government Official",
      },
      ...prev,
    ]);

    setActionSuccessNotice(`Ticket status updated to "${newStatus.replace(/_/g, " ")}"`);
    setTimeout(() => setActionSuccessNotice(null), 3000);
  };

  // Department Change Handler
  const handleDepartmentChange = (newDept: string) => {
    setCurrentDepartment(newDept);
    setComplaint((prev) => ({
      ...prev,
      assignedDepartment: newDept,
      updatedAt: new Date().toISOString(),
    }));

    setChecklist((prev) => ({
      ...prev,
      departmentAssigned: true,
    }));

    setTimeline((prev) => [
      {
        id: `t-${Date.now()}`,
        title: `Reassigned to ${newDept}`,
        description: `Jurisdictional transfer initiated by reviewing officer.`,
        timestamp: "Just now",
        actor: "Government Official",
      },
      ...prev,
    ]);

    setActionSuccessNotice(`Assigned to ${newDept}`);
    setTimeout(() => setActionSuccessNotice(null), 3000);
  };

  // Send Citizen Update
  const handleSendCitizenUpdate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!citizenUpdateText.trim()) return;

    const newUpdate: CitizenUpdate = {
      id: `cu-${Date.now()}`,
      message: citizenUpdateText.trim(),
      timestamp: "Just now",
      sender: `${currentDepartment} (Official)`,
      type: updateType,
    };

    setCitizenUpdates((prev) => [newUpdate, ...prev]);

    setTimeline((prev) => [
      {
        id: `t-${Date.now()}`,
        title: `Citizen Update Sent: ${updateType}`,
        description: citizenUpdateText.trim().slice(0, 80) + "...",
        timestamp: "Just now",
        actor: "Official Communication",
      },
      ...prev,
    ]);

    setChecklist((prev) => ({
      ...prev,
      responseInitiated: true,
    }));

    setCitizenUpdateText("");
    setActionSuccessNotice("Official update dispatched to citizen via SMS & App notification.");
    setTimeout(() => setActionSuccessNotice(null), 3500);
  };

  // Add Internal Note
  const handleAddInternalNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!internalNoteText.trim()) return;

    const newNote: InternalNote = {
      id: `in-${Date.now()}`,
      note: internalNoteText.trim(),
      author: "Verified Official (You)",
      timestamp: "Just now",
    };

    setInternalNotes((prev) => [newNote, ...prev]);
    setInternalNoteText("");
    setActionSuccessNotice("Internal note saved to incident log.");
    setTimeout(() => setActionSuccessNotice(null), 3000);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
      {isUnknownReport && (
        <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          This review page is still a demo. No saved report matches this URL, so a
          sample record is shown for layout preview only. Do not use it for decisions.
        </div>
      )}
      {/* Top Bar / Back button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b">
        <div className="flex items-center gap-3">
          <Button
            asChild
            variant="outline"
            size="sm"
            className="h-9 px-3 gap-1.5 text-xs font-semibold"
          >
            <Link href="/government">
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Dashboard</span>
            </Link>
          </Button>

          <span className="text-muted-foreground hidden sm:inline">|</span>

          <div className="flex items-center gap-2">
            <span className="font-mono text-xs px-2 py-0.5 rounded bg-muted text-muted-foreground border">
              Ticket #{complaint.id}
            </span>
            <PriorityBadge priority={complaint.priority} />
            <StatusBadge status={currentStatus} />
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant="outline"
            className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30"
          >
            Official Review Mode
          </Badge>
        </div>
      </div>

      {/* Global Success Notification */}
      {actionSuccessNotice && (
        <div className="p-3.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2 animate-fade-in shadow-sm">
          <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span className="font-medium">{actionSuccessNotice}</span>
        </div>
      )}

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* ========================================================================= */}
        {/* LEFT COLUMN: WIDER (Col-span 7 or 8)                                      */}
        {/* ========================================================================= */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Main Report Details Card */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-4">
              <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
                <CategoryIcon category={complaint.category} size={15} />
                <span className="font-semibold text-foreground uppercase tracking-wide">
                  {categoryConfig[complaint.category]?.label || complaint.category}
                </span>
                <span>•</span>
                <span>Filed {new Date(complaint.createdAt).toLocaleDateString()}</span>
              </div>
              <CardTitle className="text-xl sm:text-2xl font-bold text-foreground">
                {complaint.title}
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-6">
              {/* Full Description */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Citizen Report Statement
                </h3>
                <div className="p-4 rounded-lg bg-muted/40 border text-sm text-foreground leading-relaxed whitespace-pre-wrap">
                  {complaint.description}
                </div>
              </div>

              {/* Image Gallery Placeholder / Preview */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <ImageIcon className="h-4 w-4" />
                    <span>Evidence & Incident Photos</span>
                  </h3>
                  <span className="text-xs text-muted-foreground">
                    {complaint.images.length} attachment{complaint.images.length !== 1 ? "s" : ""}
                  </span>
                </div>

                {complaint.images.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {complaint.images.map((imgUrl, index) => (
                      <div
                        key={index}
                        className="relative group rounded-xl overflow-hidden border bg-muted/20 aspect-video shadow-sm"
                      >
                        <img
                          src={imgUrl}
                          alt={`Report image ${index + 1}`}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                          <span className="text-xs text-white font-medium">
                            Citizen Upload #{index + 1}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 rounded-xl border border-dashed text-center flex flex-col items-center justify-center gap-2 bg-muted/10">
                    <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
                    <p className="text-sm font-medium text-muted-foreground">
                      No photographic imagery attached
                    </p>
                    <p className="text-xs text-muted-foreground/80">
                      Citizen filed report via phone hotline or audio description.
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Communication Panel: Send Update to Citizen */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <MessageSquare className="h-5 w-5 text-primary" />
                <span>Citizen Communication Dispatch</span>
              </CardTitle>
              <CardDescription>
                Send direct status updates, instructions, or resolution verification requests to the reporting citizen.
              </CardDescription>
            </CardHeader>

            <CardContent className="p-5 space-y-4">
              <form onSubmit={handleSendCitizenUpdate} className="space-y-3">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="w-full sm:w-56">
                    <Select
                      value={updateType}
                      onChange={(e) => setUpdateType(e.target.value)}
                      className="text-xs h-9"
                    >
                      <option value="Progress Update">Progress Update</option>
                      <option value="Inspection Notice">Inspection Notice</option>
                      <option value="Information Request">Information Request</option>
                      <option value="Work Completed">Work Completed</option>
                      <option value="Resolution Confirmed">Resolution Confirmed</option>
                    </Select>
                  </div>
                </div>

                <Textarea
                  placeholder="Type an official message or update to the citizen (e.g. 'A maintenance crew has been dispatched and will arrive between 2:00 PM and 4:00 PM today...')"
                  value={citizenUpdateText}
                  onChange={(e) => setCitizenUpdateText(e.target.value)}
                  className="min-h-[100px] text-sm"
                />

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-muted-foreground">
                    Direct SMS and mobile push notification will be triggered upon sending.
                  </span>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!citizenUpdateText.trim()}
                    className="gap-1.5 font-semibold"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Send Update</span>
                  </Button>
                </div>
              </form>

              {/* Citizen Communication Log */}
              <div className="space-y-3 pt-4 border-t">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  Dispatched Updates to Citizen ({citizenUpdates.length})
                </h4>

                <div className="space-y-2.5">
                  {citizenUpdates.map((update) => (
                    <div
                      key={update.id}
                      className="p-3.5 rounded-lg bg-muted/40 border space-y-1.5 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[10px] py-0 px-1.5">
                            {update.type}
                          </Badge>
                          <span className="font-semibold text-foreground">
                            {update.sender}
                          </span>
                        </div>
                        <span className="text-muted-foreground">{update.timestamp}</span>
                      </div>
                      <p className="text-foreground leading-relaxed">{update.message}</p>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Timeline of Actions */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <History className="h-5 w-5 text-indigo-500" />
                <span>Action Audit Trail & Event Timeline</span>
              </CardTitle>
              <CardDescription>
                Chronological record of system triage, official reviews, and field events
              </CardDescription>
            </CardHeader>

            <CardContent className="p-6">
              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {timeline.map((event) => (
                  <div key={event.id} className="relative group">
                    <span
                      className={cn(
                        "absolute -left-6 top-1 h-3.5 w-3.5 rounded-full border-2 border-background",
                        event.isAi
                          ? "bg-indigo-500 ring-4 ring-indigo-500/20"
                          : "bg-primary ring-4 ring-primary/20"
                      )}
                    />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-foreground">
                          {event.title}
                        </span>
                        <span className="text-muted-foreground font-mono">
                          {event.timestamp}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {event.description}
                      </p>
                      <span className="inline-block text-[11px] font-medium text-foreground/70 bg-muted px-2 py-0.5 rounded">
                        Logged by: {event.actor}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT SIDEBAR (Col-span 5 or 4)                                           */}
        {/* ========================================================================= */}
        <div className="lg:col-span-5 xl:col-span-4 space-y-6">
          {/* Card 1: AI Recommendations Card (Gradient border) */}
          <div className="rounded-xl p-[2px] bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 shadow-md">
            <Card className="rounded-[10px] border-0 bg-card">
              <CardHeader className="pb-3 border-b">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-bold flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-indigo-500" />
                    <span>AI Recommendations</span>
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="text-xs font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-200"
                  >
                    {Math.round((complaint.aiAnalysis?.confidence ?? 0.95) * 100)}%
                    Confidence
                  </Badge>
                </div>
                <CardDescription>
                  Neural vision & natural language triage analysis
                </CardDescription>
              </CardHeader>

              <CardContent className="p-4 space-y-3.5 text-xs">
                {complaint.aiAnalysis ? (
                  <>
                    <div className="space-y-1">
                      <span className="text-muted-foreground">Suggested Category:</span>
                      <div className="flex items-center gap-1.5 font-semibold text-foreground">
                        <CategoryIcon
                          category={complaint.aiAnalysis.suggestedCategory}
                          size={15}
                        />
                        <span className="capitalize">
                          {categoryConfig[complaint.aiAnalysis.suggestedCategory]?.label ||
                            complaint.aiAnalysis.suggestedCategory}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-muted-foreground">Suggested Priority:</span>
                      <div>
                        <PriorityBadge
                          priority={complaint.aiAnalysis.suggestedPriority}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-muted-foreground">Suggested Department:</span>
                      <p className="font-semibold text-foreground">
                        {complaint.aiAnalysis.suggestedDepartment}
                      </p>
                    </div>

                    {complaint.aiAnalysis.imageAnalysis && (
                      <div className="p-2.5 rounded bg-muted/60 border text-[11px] text-muted-foreground leading-relaxed">
                        <strong className="text-foreground block mb-0.5">
                          Computer Vision Insight:
                        </strong>
                        {complaint.aiAnalysis.imageAnalysis}
                      </div>
                    )}

                    <Button
                      onClick={handleAcceptAi}
                      disabled={aiAccepted}
                      variant={aiAccepted ? "success" : "default"}
                      className="mt-2 w-full text-xs font-semibold"
                    >
                      {aiAccepted ? (
                        <>
                          <Check className="h-3.5 w-3.5 mr-1.5" />
                          AI Suggestions Accepted
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-3.5 w-3.5 mr-1.5" />
                          Accept AI Suggestion
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <p className="text-muted-foreground text-center py-3">
                    No automated AI triage profile generated for this ticket.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Card 2: Verification Checklist Card */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-3 border-b">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <CheckSquare className="h-4 w-4 text-emerald-500" />
                  <span>Verification Checklist</span>
                </CardTitle>
                <span className="text-xs font-semibold text-muted-foreground">
                  {completedCount}/5 Complete
                </span>
              </div>
              <Progress value={checklistPercent} className="h-1.5 mt-2" />
            </CardHeader>

            <CardContent className="p-4 space-y-3">
              {[
                {
                  key: "locationVerified",
                  label: "Location verified on GIS map",
                },
                {
                  key: "categoryConfirmed",
                  label: "Category & classification confirmed",
                },
                {
                  key: "priorityAssessed",
                  label: "Urgency / priority assessed",
                },
                {
                  key: "departmentAssigned",
                  label: "Department & unit assigned",
                },
                {
                  key: "responseInitiated",
                  label: "Citizen response initiated",
                },
              ].map((item) => (
                <div key={item.key} className="flex items-center gap-2.5">
                  <Checkbox
                    id={`check-${item.key}`}
                    checked={checklist[item.key as keyof typeof checklist]}
                    onCheckedChange={(checked) =>
                      setChecklist((prev) => ({
                        ...prev,
                        [item.key]: Boolean(checked),
                      }))
                    }
                  />
                  <Label
                    htmlFor={`check-${item.key}`}
                    className="text-xs font-medium cursor-pointer select-none text-foreground"
                  >
                    {item.label}
                  </Label>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Card 3: Actions Card */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Building2 className="h-4 w-4 text-primary" />
                <span>Government Actions</span>
              </CardTitle>
              <CardDescription>
                Assign official department and adjust lifecycle status
              </CardDescription>
            </CardHeader>

            <CardContent className="p-4 space-y-4">
              {/* Assign Department */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">
                  Assign Department
                </Label>
                <Select
                  value={currentDepartment}
                  onChange={(e) => handleDepartmentChange(e.target.value)}
                  className="text-xs h-9"
                >
                  <option value="Department of Public Works and Highways (DPWH)">
                    Public Works (DPWH)
                  </option>
                  <option value="City Disaster Risk Reduction and Management Office (CDRRMO)">
                    Disaster Risk Reduction (CDRRMO)
                  </option>
                  <option value="Environmental Protection and Waste Management Department (EPWMD)">
                    Health & Sanitation (EPWMD)
                  </option>
                  <option value="Meralco / City Engineering Office">
                    Electrical (City Engineering)
                  </option>
                  <option value="Manila Water / Metropolitan Waterworks and Sewerage System">
                    Water Supply (Manila Water / MWSS)
                  </option>
                  <option value="Department of Environment and Natural Resources (DENR)">
                    Environmental (DENR)
                  </option>
                  <option value="Quezon City Police District & Task Force Streetlighting">
                    Public Safety (Police / Task Force)
                  </option>
                </Select>
              </div>

              {/* Update Status */}
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold text-foreground">
                  Update Status
                </Label>
                <Select
                  value={currentStatus}
                  onChange={(e) =>
                    handleStatusChange(e.target.value as ComplaintStatus)
                  }
                  className="text-xs h-9"
                >
                  <option value="pending">Pending</option>
                  <option value="in_review">In Review</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="closed">Closed</option>
                </Select>
              </div>

              {/* Add Internal Note */}
              <div className="space-y-2 pt-2 border-t">
                <Label className="text-xs font-semibold text-foreground">
                  Internal Officer Notes
                </Label>
                <Textarea
                  placeholder="Private internal note for dispatch team..."
                  value={internalNoteText}
                  onChange={(e) => setInternalNoteText(e.target.value)}
                  className="text-xs min-h-[60px]"
                />
                <Button
                  onClick={handleAddInternalNote}
                  disabled={!internalNoteText.trim()}
                  size="sm"
                  variant="secondary"
                  className="w-full text-xs font-semibold"
                >
                  Add Internal Note
                </Button>

                {/* Display Internal Notes */}
                {internalNotes.length > 0 && (
                  <div className="space-y-2 pt-2">
                    {internalNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-2.5 rounded bg-muted/50 border text-[11px] space-y-1"
                      >
                        <div className="flex items-center justify-between text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {note.author}
                          </span>
                          <span>{note.timestamp}</span>
                        </div>
                        <p className="text-foreground">{note.note}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Card 4: Report Info Card */}
          <Card className="shadow-sm border">
            <CardHeader className="pb-3 border-b">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <span>Report Information</span>
              </CardTitle>
            </CardHeader>

            <CardContent className="p-4 space-y-3 text-xs">
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">
                    Location & GPS
                  </span>
                  <span className="text-muted-foreground">
                    {complaint.location.address}
                  </span>
                  {complaint.location.barangay && (
                    <span className="text-muted-foreground block font-medium">
                      {complaint.location.barangay}
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-muted-foreground block mt-0.5">
                    Lat: {complaint.location.lat}, Lng: {complaint.location.lng}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-2 border-t">
                <User className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">
                    Reporting Citizen
                  </span>
                  <span className="text-foreground font-medium">
                    {complaint.author.name}
                  </span>
                  <span className="text-[10px] font-mono text-muted-foreground block">
                    Citizen ID: {complaint.author.id}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-2 border-t">
                <Calendar className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">
                    Submission Timestamp
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(complaint.createdAt).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 pt-2 border-t">
                <Clock className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-foreground block">
                    Last Activity
                  </span>
                  <span className="text-muted-foreground">
                    {new Date(complaint.updatedAt).toLocaleString("en-US", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
