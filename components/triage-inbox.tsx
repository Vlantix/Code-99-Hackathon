"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  Clock,
  ImageIcon,
  Layers,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { relativeTime, ticketRef, timestamp } from "@/lib/format";
import {
  AI_MANUAL_REVIEW_CONFIDENCE,
  CATEGORY_LABELS,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
  LANGUAGE_LABELS,
  PRIORITY_LABELS,
  PRIORITY_RANK,
  STATUS_LABELS,
  isDispatched,
  isInTriage,
} from "@/lib/report-labels";
import type { ReportDetail, ReportSummary, Viewer } from "@/lib/reports";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";

type Filter = "all" | "critical" | "high" | "review" | "routine";
type View = "duplicates" | "dispatched" | null;

const FILTERS: {
  id: Filter;
  label: string;
  dot?: string;
  icon?: typeof Clock;
  iconClass?: string;
}[] = [
  { id: "all", label: "All" },
  { id: "critical", label: "Critical", dot: "bg-red-600" },
  { id: "high", label: "High", dot: "bg-amber-600" },
  {
    id: "review",
    label: "Needs Review",
    icon: AlertTriangle,
    iconClass: "text-amber-600",
  },
  { id: "routine", label: "Routine", icon: Clock, iconClass: "text-blue-600" },
];

const PRIORITY_CHIP: Record<ComplaintPriority, string> = {
  critical: "border-red-400 bg-red-100 text-red-700",
  high: "border-amber-400 bg-amber-100 text-amber-800",
  normal: "border-blue-300 bg-blue-100 text-blue-700",
  low: "border-blue-300 bg-blue-100 text-blue-700",
};

const PRIORITY_DOT: Record<ComplaintPriority, string> = {
  critical: "bg-red-600",
  high: "bg-amber-600",
  normal: "bg-blue-600",
  low: "bg-blue-600",
};

const STATUS_CHIP: Record<ComplaintStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-700",
  in_review: "border-amber-200 bg-amber-50 text-amber-700",
  assigned: "border-blue-200 bg-blue-50 text-blue-700",
  in_progress: "border-blue-200 bg-blue-50 text-blue-700",
  resolved: "border-blue-200 bg-blue-50 text-blue-700",
  closed: "border-slate-200 bg-slate-50 text-slate-600",
};

function PriorityBadge({ priority }: { priority: ComplaintPriority }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-[2px] text-[10px] font-extrabold uppercase tracking-[0.04em] ${PRIORITY_CHIP[priority]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT[priority]}`} />
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

function buildDraft(report: ReportSummary, attempt = 0) {
  const place = report.address || report.barangayName || "inyo nga lugar";
  const openings = [
    "Maayong adlaw!",
    "Maayong adlaw sa inyo!",
    "Maayong adlaw, ka-barangay!",
  ];
  const closing =
    attempt % 2 === 0
      ? "Salamat gid sa pag-report kag sa pagbulig sa barangay."
      : "Salamat gid sa pagsalig. I-update namon kamo sa pinakamadali nga tion.";

  return `${openings[attempt % openings.length]} Nabaton na namon ang inyong report parte sa ${report.title.toLowerCase()} sa ${place}. Ginpaabot na ini sa ${CATEGORY_LABELS[report.category]} nga team sang barangay para maaksyunan gilayon. Makita ninyo ang pinakabag-o nga update sa inyo tracking page. ${closing}`;
}

export function TriageInbox({
  viewer,
  reports,
  officeLabel,
  initialView,
}: {
  viewer: Viewer;
  reports: ReportSummary[];
  officeLabel: string;
  initialView: View;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const [unmerged, setUnmerged] = useState<string[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const [simulateError, setSimulateError] = useState<string | null>(null);
  const [openClusters, setOpenClusters] = useState<string[]>([]);

  const simulateReport = async () => {
    setSimulating(true);
    setSimulateError(null);
    try {
      const response = await fetch("/api/reports/simulate", { method: "POST" });
      const payload = (await response.json()) as { id?: string; error?: string };
      if (!response.ok || !payload.id) {
        throw new Error(payload.error ?? "Could not simulate a report.");
      }
      router.refresh();
    } catch (error) {
      setSimulateError(
        error instanceof Error ? error.message : "Could not simulate a report.",
      );
    } finally {
      setSimulating(false);
    }
  };

  const live = useMemo(
    () => reports.filter((report) => !unmerged.includes(report.id)),
    [reports, unmerged],
  );

  const clusterSizes = useMemo(() => {
    const sizes = new Map<string, number>();
    for (const report of live) {
      if (!report.duplicateOf) continue;
      sizes.set(report.duplicateOf, (sizes.get(report.duplicateOf) ?? 0) + 1);
    }
    return sizes;
  }, [live]);

  // The duplicate tickets merged into each master ticket, for the inline
  // "Merged reports" disclosure on the queue card.
  const clusterMembers = useMemo(() => {
    const members = new Map<string, ReportSummary[]>();
    for (const report of live) {
      if (!report.duplicateOf) continue;
      const list = members.get(report.duplicateOf) ?? [];
      list.push(report);
      members.set(report.duplicateOf, list);
    }
    return members;
  }, [live]);

  const scoped = useMemo(() => {
    if (initialView === "duplicates") {
      // One row per cluster: the master ticket merged reports point at, while
      // it is still awaiting a dispatch decision.
      return live.filter(
        (report) =>
          (clusterSizes.get(report.id) ?? 0) > 0 && !isDispatched(report.status),
      );
    }
    if (initialView === "dispatched") {
      return live.filter((report) => isDispatched(report.status));
    }
    return live;
  }, [live, initialView, clusterSizes]);

  const sorted = useMemo(
    () =>
      [...scoped].sort((a, b) => {
        const priority = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority];
        if (priority !== 0) return priority;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }),
    [scoped],
  );

  const filtered = useMemo(() => {
    if (filter === "all") return sorted;
    if (filter === "review") {
      return sorted.filter((report) => isInTriage(report.status));
    }
    if (filter === "routine") {
      return sorted.filter(
        (report) => report.priority === "normal" || report.priority === "low",
      );
    }
    return sorted.filter((report) => report.priority === filter);
  }, [sorted, filter]);

  const counts = useMemo(
    () => ({
      all: sorted.length,
      critical: sorted.filter((report) => report.priority === "critical").length,
      high: sorted.filter((report) => report.priority === "high").length,
      review: sorted.filter((report) => isInTriage(report.status)).length,
    }),
    [sorted],
  );

  const selected =
    sorted.find((report) => report.id === selectedId) ?? sorted[0] ?? null;
  const cluster = useMemo(
    () =>
      selected ? live.filter((report) => report.duplicateOf === selected.id) : [],
    [live, selected],
  );

  return (
    <div className="grid min-h-dvh grid-cols-1 bg-white lg:h-dvh lg:grid-cols-[432px_minmax(0,1fr)]">
      <section className="flex min-h-0 flex-col border-b border-slate-200 lg:h-dvh lg:border-b-0 lg:border-r">
        <header className="border-b border-slate-100 px-4 pb-3 pt-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h1 className="truncate font-heading text-lg font-extrabold tracking-tight text-slate-900">
                {officeLabel} — Triage Queue
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {viewer.role === "admin"
                  ? "Sorted by AI urgency & semantic cluster volume"
                  : "Sorted by AI urgency & semantic cluster volume · your barangay"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void simulateReport()}
              disabled={simulating}
              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[10px] border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:text-blue-700 disabled:cursor-progress disabled:opacity-60"
            >
              <Plus className="h-3.5 w-3.5 text-blue-600" strokeWidth={2.6} />
              {simulating ? "Creating..." : "Simulate Report"}
            </button>
          </div>

          <div className="mt-3 flex gap-1.5 overflow-x-auto scroll-smooth touch-pan-x [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {FILTERS.map((item) => {
              const active = filter === item.id;
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(item.id)}
                  className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-blue-300 bg-blue-50 text-blue-700"
                      : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                  }`}
                >
                  {item.dot && (
                    <span className={`h-1.5 w-1.5 rounded-full ${item.dot}`} />
                  )}
                  {Icon && (
                    <Icon className={`h-3 w-3 ${item.iconClass ?? ""}`} />
                  )}
                  {item.label}
                  {item.id === "all" && (
                    <span className="text-[10px] font-bold text-slate-500">
                      {counts.all}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {simulateError && (
            <p
              role="alert"
              className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[10px] font-medium text-red-700"
            >
              {simulateError}
            </p>
          )}

          {initialView && (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5">
              <span className="text-[10px] font-medium text-blue-800">
                {initialView === "duplicates"
                  ? "Showing tickets with duplicate clusters"
                  : "Showing approved & dispatched tickets"}
              </span>
              <Link
                href="/government"
                className="inline-flex items-center gap-0.5 text-[10px] font-bold text-blue-700 hover:underline"
              >
                <X className="h-2.5 w-2.5" /> Clear
              </Link>
            </div>
          )}
        </header>

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto bg-slate-50/70 p-3">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
              <AlertCircle className="mx-auto h-5 w-5 text-slate-300" />
              <p className="mt-2 text-xs font-semibold text-slate-600">
                {reports.length === 0
                  ? "No reports in scope yet"
                  : "No reports match this view"}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                {reports.length === 0
                  ? "Resident sumbongs will appear here as they are filed."
                  : "Pick another filter to see the rest of the queue."}
              </p>
            </div>
          ) : (
            filtered.map((report) => {
              const active = selected?.id === report.id;
              const mergedReports = clusterMembers.get(report.id) ?? [];
              const expanded = openClusters.includes(report.id);
              const needsReview =
                isInTriage(report.status) &&
                (report.aiConfidence === null ||
                  report.aiConfidence < AI_MANUAL_REVIEW_CONFIDENCE);
              return (
                <div
                  key={report.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={active}
                  onClick={() => setSelectedId(report.id)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setSelectedId(report.id);
                    }
                  }}
                  className={`w-full cursor-pointer rounded-xl border bg-white px-3 py-2.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${
                    active
                      ? "border-blue-600 shadow-[0_0_0_3px_rgba(37,99,235,0.10)]"
                      : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <PriorityBadge priority={report.priority} />
                    <span className="truncate font-mono text-[10px] font-bold text-slate-500">
                      {ticketRef(report.id)} · {relativeTime(report.createdAt)}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm leading-[1.5] text-slate-700">
                    {report.description}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-[2px] text-[10px] font-medium text-slate-600">
                      {CATEGORY_LABELS[report.category]}
                    </span>
                    {mergedReports.length > 0 && (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenClusters((current) =>
                            current.includes(report.id)
                              ? current.filter((id) => id !== report.id)
                              : [...current, report.id],
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-violet-200 bg-violet-50 px-2 py-[2px] text-[10px] font-semibold text-violet-700 transition hover:bg-violet-100"
                      >
                        <Layers className="h-2.5 w-2.5" />
                        Merged reports
                        <ChevronDown
                          className={`h-2.5 w-2.5 transition-transform ${expanded ? "rotate-180" : ""}`}
                        />
                      </button>
                    )}
                    {needsReview && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-[2px] text-[10px] font-semibold text-amber-700">
                        <AlertTriangle className="h-2.5 w-2.5" />
                        Needs Manual Review
                      </span>
                    )}
                  </div>

                  {expanded && mergedReports.length > 0 && (
                    <ul className="mt-2 space-y-1 rounded-lg border border-violet-100 bg-violet-50/50 p-2">
                      {mergedReports.map((duplicate) => (
                        <li
                          key={duplicate.id}
                          className="flex items-baseline gap-1.5 text-[10px]"
                        >
                          <span className="shrink-0 font-mono font-semibold text-slate-500">
                            {ticketRef(duplicate.id)}
                          </span>
                          <span className="min-w-0 flex-1 truncate text-slate-700">
                            {duplicate.title}
                          </span>
                          <span className="shrink-0 text-slate-400">
                            {relativeTime(duplicate.createdAt)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      {selected ? (
        <TriageDetail
          key={selected.id}
          report={selected}
          cluster={cluster}
          onSaved={() => router.refresh()}
          onUnmerged={(id) => setUnmerged((current) => [...current, id])}
        />
      ) : (
        <section className="flex items-center justify-center bg-slate-50/70 p-8">
          <div className="max-w-sm text-center">
            <MessageSquare className="mx-auto h-6 w-6 text-slate-300" />
            <p className="mt-3 text-sm font-semibold text-slate-600">
              Select a report to triage
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Pick a ticket from the queue to review the details, set urgency and
              publish an update to the resident.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

function TriageDetail({
  report,
  cluster,
  onSaved,
  onUnmerged,
}: {
  report: ReportSummary;
  cluster: ReportSummary[];
  onSaved: () => void;
  onUnmerged: (id: string) => void;
}) {
  const [detail, setDetail] = useState<ReportDetail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [status, setStatus] = useState<ComplaintStatus>(report.status);
  const [priority, setPriority] = useState<ComplaintPriority>(report.priority);
  const [category, setCategory] = useState<ComplaintCategory>(report.category);
  const [draft, setDraft] = useState(() => buildDraft(report));
  const [draftTouched, setDraftTouched] = useState(false);
  const [drafting, setDrafting] = useState(false);
  const [draftError, setDraftError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [unmerging, setUnmerging] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    const load = async () => {
      try {
        const response = await fetch(`/api/reports/${report.id}`, {
          signal: controller.signal,
        });
        const payload = (await response.json()) as {
          report?: ReportDetail;
          error?: string;
        };
        if (!response.ok || !payload.report) {
          throw new Error(payload.error ?? "Could not load this report.");
        }
        setDetail(payload.report);
        setLoadError(null);
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(
          error instanceof Error ? error.message : "Could not load this report.",
        );
      }
    };

    void load();
    return () => controller.abort();
  }, [report.id, reloadKey]);

  const confidence =
    detail?.aiConfidence != null ? Math.round(detail.aiConfidence * 100) : null;
  const citizens = 1 + cluster.length;

  // Until the officer edits, show the draft Gemini wrote during intake and
  // fall back to the local template when AI is unavailable.
  const draftText = draftTouched
    ? draft
    : (detail?.aiAnalysis?.reply ?? draft);

  const save = async (options: { sendReply: boolean }) => {
    setSaving(true);
    setSaveError(null);
    setSaved(null);

    // Approving dispatches the ticket: anything still in triage moves to the
    // committee queue, so it leaves "Needs Review" and shows up under
    // Approved & Dispatched. Explicit picks (in progress, resolved…) are kept.
    const nextStatus: ComplaintStatus =
      options.sendReply && isInTriage(status) ? "assigned" : status;

    const body: Record<string, unknown> = {
      status: nextStatus,
      priority,
      category,
      ...(options.sendReply ? { note: draftText.trim() } : {}),
    };

    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Could not save those changes.");
      }

      if (options.sendReply) {
        // One approval answers every resident merged into this ticket.
        for (const duplicate of cluster) {
          const childResponse = await fetch(`/api/reports/${duplicate.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: nextStatus, note: draftText.trim() }),
          });
          if (!childResponse.ok) {
            const childPayload = (await childResponse.json()) as {
              error?: string;
            };
            throw new Error(
              childPayload.error ?? "Could not notify every merged reporter.",
            );
          }
        }
      }

      setStatus(nextStatus);
      setSaved(
        options.sendReply
          ? `Reply sent to ${citizens} resident${citizens === 1 ? "" : "s"} · moved to Approved & Dispatched.`
          : "Saved · the resident timeline was updated.",
      );
      setReloadKey((key) => key + 1);
      onSaved();
      setTimeout(() => setSaved(null), 5000);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not save those changes.",
      );
    } finally {
      setSaving(false);
    }
  };

  const regenerateDraft = async () => {
    setDrafting(true);
    setDraftError(null);
    try {
      const response = await fetch(`/api/reports/${report.id}/reply-draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ variant: attempt + 1 }),
      });
      const payload = (await response.json()) as {
        draft?: string;
        error?: string;
      };
      if (!response.ok || !payload.draft) {
        throw new Error(payload.error ?? "Could not draft a reply.");
      }
      setDraft(payload.draft);
      setDraftTouched(true);
      setAttempt((value) => value + 1);
    } catch (error) {
      setDraftError(
        error instanceof Error ? error.message : "Could not draft a reply.",
      );
    } finally {
      setDrafting(false);
    }
  };

  const unmerge = async (id: string) => {
    setUnmerging(id);
    setSaveError(null);
    try {
      const response = await fetch(`/api/reports/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unmerge: true }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Could not unmerge that report.");
      }
      onUnmerged(id);
      // Keep the sidebar cluster count in step with the merged set.
      onSaved();
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Could not unmerge that report.",
      );
    } finally {
      setUnmerging(null);
    }
  };

  return (
    <section className="flex min-h-0 flex-col bg-white lg:h-dvh">
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[900px] px-5 pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-bold text-slate-600">
                  {ticketRef(report.id)}
                </span>
                <PriorityBadge priority={priority} />
                <span
                  className={`rounded-full border px-2 py-[2px] text-[10px] font-semibold ${STATUS_CHIP[status]}`}
                >
                  {STATUS_LABELS[status]}
                </span>
              </div>

              <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500">
                <MapPin className="h-3 w-3 text-slate-400" />
                <span>
                  Extracted Location:{" "}
                  <span className="font-medium text-slate-700">
                    {report.address}
                  </span>
                </span>
                <span className="text-slate-300">·</span>
                <span>Received {relativeTime(report.createdAt)}</span>
              </p>
            </div>

            <div className="w-32 shrink-0 text-right">
              <p className="text-[10px] font-semibold text-slate-500">
                AI Confidence{" "}
                <span className="text-sm font-extrabold text-slate-900">
                  {confidence !== null ? `${confidence}%` : "—"}
                </span>
              </p>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-blue-100">
                <div
                  className="h-full rounded-full bg-blue-600"
                  style={{ width: `${confidence ?? 0}%` }}
                />
              </div>
            </div>
          </div>

          <div className="mt-3.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Original resident message (masked)
              </p>
              {detail?.aiAnalysis?.language && (
                <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-[2px] text-[10px] font-semibold text-blue-700">
                  <Sparkles className="h-2.5 w-2.5" />
                  Detected: {LANGUAGE_LABELS[detail.aiAnalysis.language]}
                </span>
              )}
            </div>
            <p className="mt-2 text-sm leading-[1.6] text-slate-800">
              &ldquo;{report.description}&rdquo;
            </p>
            {detail?.aiAnalysis?.summary && (
              <p className="mt-2 border-t border-slate-200 pt-2 text-[11px] leading-5 text-slate-600">
                <span className="font-bold text-slate-700">AI assessment:</span>{" "}
                {detail.aiAnalysis.summary}
              </p>
            )}
            {detail?.aiAnalysis?.source === "unavailable" && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10px] font-medium text-amber-800">
                AI triage could not run for this report.
                {detail?.aiAnalysis?.error && (
                  <span className="block mt-1 font-normal opacity-80">
                    {String(detail.aiAnalysis.error)}
                  </span>
                )}
              </p>
            )}
          </div>

          <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-900">
                Assigned Committee / Category
              </span>
              <select
                value={category}
                onChange={(event) =>
                  setCategory(event.target.value as ComplaintCategory)
                }
                className="h-9 w-full rounded-[10px] border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              >
                {COMPLAINT_CATEGORIES.map((value) => (
                  <option key={value} value={value}>
                    {CATEGORY_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-900">
                Urgency Priority Level
              </span>
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as ComplaintPriority)
                }
                className="h-9 w-full rounded-[10px] border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              >
                {COMPLAINT_PRIORITIES.map((value) => (
                  <option key={value} value={value}>
                    {PRIORITY_LABELS[value].toUpperCase()}
                    {value === "critical" ? " (Immediate Dispatch)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-slate-900">
                Case Status
              </span>
              {/*
                "Needs review" duplicates "Pending review" for staff, so it is not
                offered. A case already sitting in that state keeps it listed so
                the field never shows a status the case does not have.
              */}
              <select
                value={status}
                onChange={(event) =>
                  setStatus(event.target.value as ComplaintStatus)
                }
                className="h-9 w-full rounded-[10px] border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
              >
                {COMPLAINT_STATUSES.filter(
                  (value) => value !== "in_review" || value === status,
                ).map((value) => (
                  <option key={value} value={value}>
                    {STATUS_LABELS[value]}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <Link
                href={`/reports/${report.id}`}
                className="inline-flex h-9 w-full items-center justify-center rounded-[10px] border border-slate-200 bg-white text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700"
              >
                Open resident view
              </Link>
            </div>
          </div>

          {cluster.length > 0 && (
            <div className="mt-3.5 rounded-xl border border-violet-200 bg-violet-50/60 p-3">
              <p className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-violet-600 text-[10px] font-bold text-white">
                  {citizens}
                </span>
                Semantic Duplicate Cluster ({citizens} Related Reports)
              </p>
              <p className="mt-1 text-[10px] leading-4 text-violet-700/80">
                Merged by the triage pipeline within this barangay — approving
                sends 1 bulk update to all reporters.
              </p>

              <div className="mt-2 space-y-1.5">
                {cluster.map((duplicate) => (
                  <div
                    key={duplicate.id}
                    className="flex items-center gap-2 rounded-lg border border-violet-100 bg-white px-2.5 py-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs leading-5 text-slate-700">
                        &ldquo;{duplicate.description}&rdquo;
                      </p>
                      <p className="text-[10px] text-slate-500">
                        Merged · {relativeTime(duplicate.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void unmerge(duplicate.id)}
                      disabled={unmerging === duplicate.id}
                      className="h-7 shrink-0 rounded-lg border border-slate-200 bg-white px-2.5 text-[10px] font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 disabled:opacity-50"
                    >
                      {unmerging === duplicate.id ? "…" : "Unmerge"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3.5">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                <Sparkles className="h-3 w-3 text-violet-600" />
                AI drafted reply
                {detail?.aiAnalysis?.language
                  ? ` (${LANGUAGE_LABELS[detail.aiAnalysis.language]})`
                  : " (matched to resident language)"}
              </p>
              <span className="text-[10px] text-slate-400">
                Editable before sending
              </span>
            </div>
            <textarea
              value={draftText}
              onChange={(event) => {
                setDraftTouched(true);
                setDraft(event.target.value);
              }}
              maxLength={2000}
              rows={4}
              className="mt-2 min-h-[112px] w-full resize-y rounded-[10px] border border-slate-200 bg-white px-3 py-2.5 text-sm leading-[1.6] text-slate-800 outline-none transition focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
            />
            {draftError && (
              <p
                role="alert"
                className="mt-2 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[10px] font-medium text-red-700"
              >
                {draftError}
              </p>
            )}
          </div>

          {detail && detail.images.length > 0 && (
            <div className="mt-3.5 rounded-xl border border-slate-200 bg-white p-3">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                <ImageIcon className="h-3 w-3" /> Evidence ({detail.images.length})
              </p>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {detail.images.map((image) =>
                  image.url ? (
                    <a
                      key={image.path}
                      href={image.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block overflow-hidden rounded-lg border border-slate-200"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={image.url}
                        alt="Report evidence"
                        className="h-20 w-full object-cover"
                      />
                    </a>
                  ) : null,
                )}
              </div>
            </div>
          )}

          {detail && detail.updates.length > 0 && (
            <div className="mt-3.5 rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
                Case timeline
              </p>
              <ol className="mt-2 space-y-2.5">
                {detail.updates.map((update) => (
                  <li key={update.id} className="flex gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600" />
                    <div className="min-w-0">
                      <p className="text-xs leading-5 text-slate-700">
                        {update.message}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {update.authorName} · {timestamp(update.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {loadError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {loadError}
            </p>
          )}
          {saveError && (
            <p
              role="alert"
              className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {saveError}
            </p>
          )}
          {saved && (
            <p
              role="status"
              className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-800"
            >
              {saved}
            </p>
          )}

          <div className="h-4" />
        </div>
      </div>

      <footer className="border-t border-slate-200 bg-white px-5 py-3">
        <div className="mx-auto flex w-full max-w-[900px] flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-1.5 text-[10px] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
            Human-in-the-loop: No message sends without staff approval.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void regenerateDraft()}
              disabled={drafting || saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              <RotateCcw
                className={`h-3 w-3 ${drafting ? "animate-spin" : ""}`}
              />
              {drafting ? "Drafting..." : "Regenerate Draft"}
            </button>
            <button
              type="button"
              onClick={() => void save({ sendReply: false })}
              disabled={saving}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
            >
              Override Category
            </button>
            <button
              type="button"
              onClick={() => void save({ sendReply: true })}
              disabled={saving || draftText.trim().length === 0}
              className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-blue-600 px-3.5 text-xs font-bold text-white shadow-[0_4px_12px_rgba(5,150,105,0.28)] transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {saving
                ? "Sending..."
                : `Approve & Send Reply${cluster.length > 0 ? ` (${citizens} Citizens)` : ""}`}
            </button>
          </div>
        </div>
      </footer>
    </section>
  );
}
