"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ThumbsUp,
  Share2,
  Check,
  MapPin,
  Building2,
  User,
  Calendar,
  Clock,
  MessageCircle,
  AlertCircle,
  Send,
  CheckCircle2,
  FileText,
  Shield,
  ExternalLink,
} from "lucide-react";
import { mockComplaints } from "@/lib/mock-data";
import { StatusBadge } from "@/components/status-badge";
import { PriorityBadge } from "@/components/priority-badge";
import { CategoryIcon, categoryConfig } from "@/components/category-icon";
import { AIAnalysisCard } from "@/components/ai-analysis-card";
import { RelativeTime } from "@/components/relative-time";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

interface MockComment {
  id: string;
  author: {
    name: string;
    role: "citizen" | "barangay_official";
    avatar?: string;
  };
  content: string;
  createdAt: string;
}

export default function ReportDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const complaint = mockComplaints.find((c) => c.id === id);

  const [upvoted, setUpvoted] = useState(false);
  const [upvotes, setUpvotes] = useState(complaint ? complaint.upvotes : 0);
  const [copied, setCopied] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [comments, setComments] = useState<MockComment[]>([
    {
      id: "comm-1",
      author: {
        name: "Engr. Marco Santos",
        role: "barangay_official",
        avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&q=80",
      },
      content:
        "Field inspection unit dispatched. Asphalt patching and reinforcement barrier installation are scheduled for tomorrow morning.",
      createdAt: "2026-11-23T10:30:00Z",
    },
    {
      id: "comm-2",
      author: {
        name: "Brgy. Captain Jose Velasquez",
        role: "barangay_official",
        avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&q=80",
      },
      content:
        "Barangay Tanods have deployed orange traffic safety cones to divert motorists from the cave-in area.",
      createdAt: "2026-11-22T14:15:00Z",
    },
    {
      id: "comm-3",
      author: {
        name: "Maria Santos",
        role: "citizen",
        avatar: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&q=80",
      },
      content:
        "Thank you for taking action quickly! This has caused so much traffic congestion during rush hours.",
      createdAt: "2026-11-22T16:45:00Z",
    },
  ]);

  if (!complaint) {
    return (
      <div className="py-20 text-center space-y-4">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-red-100 text-red-600 dark:bg-red-950/50 dark:text-red-400">
          <AlertCircle className="h-8 w-8" />
        </div>
        <h2 className="text-2xl font-bold text-foreground">Report Not Found</h2>
        <p className="text-sm text-muted-foreground max-w-md mx-auto">
          The civic report with identifier &ldquo;{id}&rdquo; does not exist or may
          have been archived.
        </p>
        <Button asChild className="gap-2 mt-4">
          <Link href="/reports">
            <ArrowLeft className="h-4 w-4" />
            <span>Return to Community Reports</span>
          </Link>
        </Button>
      </div>
    );
  }

  const handleUpvote = () => {
    if (upvoted) {
      setUpvoted(false);
      setUpvotes((prev) => prev - 1);
    } else {
      setUpvoted(true);
      setUpvotes((prev) => prev + 1);
    }
  };

  const handleShare = () => {
    if (typeof window !== "undefined") {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;

    const commentObj: MockComment = {
      id: `comm-${Date.now()}`,
      author: {
        name: "Juan Dela Cruz (You)",
        role: "citizen",
      },
      content: newComment.trim(),
      createdAt: new Date().toISOString(),
    };

    setComments([commentObj, ...comments]);
    setNewComment("");
  };

  const timelineSteps = [
    {
      title: "Report Submitted",
      description: "Report filed by citizen with geo-tagged coordinates.",
      time: complaint.createdAt,
      done: true,
    },
    {
      title: "AI Analysis & Triage",
      description: `Auto-classified as ${complaint.category.replace(/_/g, " ")} with ${
        complaint.priority
      } priority.`,
      time: complaint.createdAt,
      done: true,
    },
    {
      title: "Assigned to Department",
      description: `Dispatched to ${complaint.assignedDepartment || "Municipal Authority"}.`,
      time: complaint.updatedAt,
      done: complaint.status !== "pending",
    },
    {
      title: "Work In Progress",
      description: complaint.assignedTo
        ? `Field team lead by ${complaint.assignedTo} dispatched to site.`
        : "Field crew dispatched to site.",
      time: complaint.updatedAt,
      done:
        complaint.status === "in_progress" ||
        complaint.status === "resolved" ||
        complaint.status === "closed",
    },
    {
      title: "Resolved & Validated",
      description: "Incident resolved and verified by municipal inspector.",
      time: complaint.resolvedAt || "Pending final sign-off",
      done: complaint.status === "resolved" || complaint.status === "closed",
    },
  ];

  return (
    <div className="space-y-8 animate-fade-in pb-16">
      {/* Top Navigation */}
      <div className="flex items-center justify-between">
        <Button
          asChild
          variant="ghost"
          size="sm"
          className="gap-2 text-muted-foreground hover:text-foreground"
        >
          <Link href="/reports">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Reports</span>
          </Link>
        </Button>
        <span className="text-xs font-mono text-muted-foreground">
          ID: {complaint.id}
        </span>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        {/* Left Column (Wider - 2 Cols) */}
        <div className="lg:col-span-2 space-y-8">
          {/* Title and Description */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <PriorityBadge priority={complaint.priority} />
              <StatusBadge status={complaint.status} />
              <Badge variant="outline" className="text-xs capitalize">
                {complaint.category.replace(/_/g, " ")}
              </Badge>
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground leading-snug">
              {complaint.title}
            </h1>

            <div className="flex items-center gap-2 text-xs sm:text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">
                {complaint.author.name}
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                Reported
                <RelativeTime date={complaint.createdAt} />
              </span>
              <span>•</span>
              <span className="flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                {complaint.location.address}
              </span>
            </div>

            <div className="p-5 rounded-xl border border-border/70 bg-card text-card-foreground text-sm sm:text-base leading-relaxed">
              <p className="text-foreground whitespace-pre-line">
                {complaint.description}
              </p>
            </div>
          </div>

          {/* Image Gallery */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
              Photographic Evidence
            </h3>
            {complaint.images && complaint.images.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {complaint.images.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    className="group relative overflow-hidden rounded-xl border border-border/80 bg-muted aspect-video shadow-sm"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={imgUrl}
                      alt={`Evidence photo ${idx + 1}`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3">
                      <span className="text-xs text-white font-medium flex items-center gap-1">
                        <ExternalLink className="h-3.5 w-3.5" />
                        Click to enlarge image
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center rounded-xl border border-dashed border-border/80 bg-muted/20 text-muted-foreground text-sm">
                No images were uploaded with this incident report.
              </div>
            )}
          </div>

          {/* Status Timeline */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <Clock className="h-4 w-4 text-primary" />
                <span>Incident Timeline &amp; Progress</span>
              </CardTitle>
              <CardDescription className="text-xs">
                Real-time tracking of civic municipal intervention
              </CardDescription>
            </CardHeader>
            <CardContent className="p-6">
              <div className="relative pl-6 space-y-6 before:absolute before:left-2 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {timelineSteps.map((step, idx) => (
                  <div key={idx} className="relative flex items-start gap-4">
                    <div
                      className={`absolute -left-6 top-1 flex h-4 w-4 items-center justify-center rounded-full border-2 ${
                        step.done
                          ? "bg-primary border-primary text-primary-foreground"
                          : "bg-background border-muted-foreground/40 text-transparent"
                      }`}
                    >
                      {step.done && <Check className="h-2.5 w-2.5" />}
                    </div>
                    <div className="flex-1 space-y-0.5">
                      <div className="flex items-center justify-between">
                        <p
                          className={`text-sm font-semibold ${
                            step.done ? "text-foreground" : "text-muted-foreground"
                          }`}
                        >
                          {step.title}
                        </p>
                        {step.time.includes("T") ? (
                          <RelativeTime
                            date={step.time}
                            className="text-[11px] text-muted-foreground"
                          />
                        ) : (
                          <span className="text-[11px] text-muted-foreground">
                            {step.time}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Comments Section */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <MessageCircle className="h-4 w-4 text-primary" />
                  <span>Official Updates &amp; Discussion</span>
                </CardTitle>
                <Badge variant="outline" className="text-xs font-semibold">
                  {comments.length} comments
                </Badge>
              </div>
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              {/* Comment Input */}
              <form onSubmit={handleAddComment} className="space-y-3">
                <Textarea
                  placeholder="Leave an official update, progress report, or citizen observation..."
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="min-h-[85px] bg-background"
                />
                <div className="flex justify-end">
                  <Button
                    type="submit"
                    size="sm"
                    disabled={!newComment.trim()}
                    className="gap-2 font-semibold"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Post Comment</span>
                  </Button>
                </div>
              </form>

              {/* Comments List */}
              <div className="space-y-4 pt-2">
                {comments.map((comm) => (
                  <div
                    key={comm.id}
                    className="flex items-start gap-3 p-3.5 rounded-xl border border-border/50 bg-muted/30"
                  >
                    <Avatar className="h-9 w-9 border border-border/70 shrink-0">
                      <AvatarImage
                        src={comm.author.avatar || ""}
                        alt={comm.author.name}
                      />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold text-xs">
                        {comm.author.name
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-xs sm:text-sm font-semibold text-foreground">
                            {comm.author.name}
                          </span>
                          {comm.author.role === "barangay_official" && (
                            <Badge
                              variant="outline"
                              className="text-[10px] bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 font-bold px-1.5 py-0"
                            >
                              Official
                            </Badge>
                          )}
                        </div>
                        <RelativeTime
                          date={comm.createdAt}
                          className="text-[11px] text-muted-foreground"
                        />
                      </div>
                      <p className="text-xs sm:text-sm text-foreground/90 leading-relaxed">
                        {comm.content}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Sidebar (1 Col) */}
        <div className="space-y-6">
          {/* Status & Category Card */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Report Status
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">
                  Current Status
                </span>
                <StatusBadge status={complaint.status} />
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs text-muted-foreground font-medium">
                  Priority Urgency
                </span>
                <PriorityBadge priority={complaint.priority} />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-border/40">
                <span className="text-xs text-muted-foreground font-medium">
                  Category
                </span>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <CategoryIcon category={complaint.category} size={16} />
                  <span>
                    {categoryConfig[complaint.category]?.label ||
                      complaint.category}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* AI Analysis Component */}
          {complaint.aiAnalysis && (
            <AIAnalysisCard analysis={complaint.aiAnalysis} />
          )}

          {/* Department & Assignment Details */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Incident Details
              </CardTitle>
            </CardHeader>
            <CardContent className="p-5 space-y-3.5 text-xs sm:text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Location</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {complaint.location.address}
                  </p>
                  {complaint.location.barangay && (
                    <p className="text-[11px] text-muted-foreground/80 font-mono mt-0.5">
                      {complaint.location.barangay}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-3 pt-2 border-t border-border/40">
                <Building2 className="h-4 w-4 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Assigned Department</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {complaint.assignedDepartment || "Unassigned"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-2 border-t border-border/40">
                <User className="h-4 w-4 text-purple-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Officer Assigned</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {complaint.assignedTo || "Pending team dispatch"}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-2 border-t border-border/40">
                <Calendar className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Reported On</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {new Date(complaint.createdAt).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 pt-2 border-t border-border/40">
                <Clock className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-foreground">Last Updated</p>
                  <p className="text-muted-foreground text-xs mt-0.5">
                    {new Date(complaint.updatedAt).toLocaleString()}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Actions: Upvote & Share */}
          <Card className="border-border/70 shadow-sm">
            <CardContent className="p-4 space-y-3">
              <Button
                variant={upvoted ? "default" : "outline"}
                className={`w-full justify-center gap-2 h-11 font-semibold transition-all ${
                  upvoted ? "bg-primary text-primary-foreground" : ""
                }`}
                onClick={handleUpvote}
              >
                <ThumbsUp
                  className={`h-4 w-4 ${upvoted ? "fill-current" : ""}`}
                />
                <span>
                  {upvoted ? "Upvoted" : "Upvote Incident"} ({upvotes})
                </span>
              </Button>

              <Button
                variant="outline"
                className="w-full justify-center gap-2 h-11 border-border/80 text-foreground font-semibold"
                onClick={handleShare}
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Link Copied to Clipboard!
                    </span>
                  </>
                ) : (
                  <>
                    <Share2 className="h-4 w-4" />
                    <span>Share Report</span>
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
