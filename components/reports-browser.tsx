"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, FileText, Plus, Search, ShieldCheck } from "lucide-react";
import { relativeTime, ticketRef } from "@/lib/format";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_PILL,
  STATUS_LABELS,
  STATUS_PILL,
} from "@/lib/report-labels";
import type { ReportSummary, Viewer } from "@/lib/reports";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "all", label: "All statuses" },
  { value: "open", label: "Open cases" },
  { value: "pending", label: "Pending review" },
  { value: "in_review", label: "Needs review" },
  { value: "assigned", label: "Assigned" },
  { value: "in_progress", label: "In progress" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
];

export function ReportsBrowser({
  viewer,
  reports,
}: {
  viewer: Viewer;
  reports: ReportSummary[];
}) {
  const isStaff = viewer.role !== "citizen";
  const [scope, setScope] = useState<"all" | "mine">("all");
  const [status, setStatus] = useState("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();

    return reports.filter((report) => {
      if (scope === "mine" && report.reporterId !== viewer.userId) return false;

      if (status === "open") {
        if (report.status === "resolved" || report.status === "closed") return false;
      } else if (status !== "all" && report.status !== status) {
        return false;
      }

      if (term.length === 0) return true;

      return (
        report.title.toLowerCase().includes(term) ||
        report.description.toLowerCase().includes(term) ||
        report.address.toLowerCase().includes(term) ||
        (report.barangayName ?? "").toLowerCase().includes(term) ||
        report.id.toLowerCase().includes(term)
      );
    });
  }, [reports, scope, status, query, viewer.userId]);

  const mineCount = reports.filter(
    (report) => report.reporterId === viewer.userId,
  ).length;

  return (
    <div className="mx-auto w-full max-w-[1240px] px-4 py-5 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[19px] font-extrabold tracking-tight text-slate-900">
            Community Reports
          </h1>
          <p className="mt-0.5 text-[11.5px] text-slate-500">
            {isStaff
              ? "Reports in your scope, newest first."
              : "Issues filed across the city. Open a case to follow its progress."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[10.5px] font-semibold text-slate-600">
            {filtered.length} of {reports.length} reports
          </span>
          <Link
            href={isStaff ? "/government" : "/reports/submit"}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white shadow-sm transition hover:bg-blue-700"
          >
            {isStaff ? (
              <>
                <ShieldCheck className="h-3 w-3" />
                Triage queue
              </>
            ) : (
              <>
                <Plus className="h-3 w-3" />
                File a sumbong
              </>
            )}
          </Link>
        </div>
      </header>

      <div className="mt-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-3.5 h-3.5 w-3.5 text-slate-400 sm:top-2.5" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search title, street, barangay, or ticket ID..."
            aria-label="Search reports"
            className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-[12px] text-slate-700 outline-none transition focus:border-blue-400 focus:bg-white focus:ring-2 focus:ring-blue-100 sm:h-8 sm:text-[11px]"
          />
        </div>

        <select
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          aria-label="Filter by status"
          className="h-10 rounded-lg border border-slate-200 bg-white px-2 text-[11.5px] font-medium text-slate-600 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:h-8 sm:text-[10.5px]"
        >
          {STATUS_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        {!isStaff && (
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
            {(
              [
                { id: "all", label: "Citywide" },
                { id: "mine", label: `My reports (${mineCount})` },
              ] as const
            ).map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={scope === option.id}
                onClick={() => setScope(option.id)}
                className={`h-10 rounded-md px-2.5 text-[11px] font-semibold transition sm:h-7 sm:text-[10px] ${
                  scope === option.id
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-5 w-5 text-slate-300" />
          <p className="mt-2 text-[12px] font-semibold text-slate-700">
            No reports match this view
          </p>
          <p className="mx-auto mt-1 max-w-sm text-[10.5px] leading-5 text-slate-500">
            {reports.length === 0
              ? "Once a resident files a sumbong it will show up here with its case timeline."
              : "Try a different status filter or clear the search."}
          </p>
          {!isStaff && (
            <Link
              href="/reports/submit"
              className="mt-4 inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white hover:bg-blue-700"
            >
              <Plus className="h-3 w-3" />
              File your first sumbong
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((report) => (
            <Link
              key={report.id}
              href={`/reports/${report.id}`}
              className="group flex flex-col rounded-xl border border-slate-200 bg-white p-3.5 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_24px_-18px_rgba(15,23,42,0.4)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                    PRIORITY_PILL[report.priority]
                  }`}
                >
                  {report.priority === "critical" && "● "}
                  {PRIORITY_LABELS[report.priority].toUpperCase()}
                </span>
                <span className="truncate text-[10px] font-medium text-slate-500">
                  {ticketRef(report.id)} · {relativeTime(report.createdAt)}
                </span>
              </div>

              <h2 className="mt-2 line-clamp-2 text-[12.5px] font-bold leading-5 text-slate-900 group-hover:text-blue-700">
                {report.title}
              </h2>
              <p className="mt-1 line-clamp-2 text-[10.5px] leading-[1.6] text-slate-500">
                {report.description}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                  {CATEGORY_LABELS[report.category]}
                </span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                    STATUS_PILL[report.status]
                  }`}
                >
                  {STATUS_LABELS[report.status]}
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <span className="truncate text-[10.5px] text-slate-500">
                  {report.barangayName ?? "Barangay not set"}
                </span>
                <span className="inline-flex shrink-0 items-center gap-1 text-[10.5px] font-semibold text-blue-700">
                  Track case
                  <ArrowUpRight className="h-3 w-3" />
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
