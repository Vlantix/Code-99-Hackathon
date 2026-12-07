import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  MapPin,
  Plus,
} from "lucide-react";
import { UnassignedNotice } from "@/components/assignment-notice";
import { BarangaySetting } from "@/components/barangay-setting";
import { PageSkeleton } from "@/components/skeletons";
import { getViewer, listActiveBarangays, listReports } from "@/lib/reports";
import {
  CATEGORY_LABELS,
  STATUS_LABELS,
  STATUS_PILL,
} from "@/lib/report-labels";
import { relativeTime, ticketRef } from "@/lib/format";

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton variant="grid" rows={3} />}>
      <ResidentHome />
    </Suspense>
  );
}

async function ResidentHome() {
  await connection();

  const viewer = await getViewer();
  if (!viewer) redirect("/auth/login?next=/dashboard");

  if (viewer.role !== "citizen") {
    if (viewer.role === "admin" || viewer.barangayId) {
      redirect("/government");
    }
    return <UnassignedNotice />;
  }

  const [reports, barangays] = await Promise.all([
    listReports(),
    listActiveBarangays(),
  ]);
  const mine = reports.filter((report) => report.reporterId === viewer.userId);
  const open = mine.filter(
    (report) =>
      report.status !== "resolved" && report.status !== "closed",
  );
  const closed = mine.filter(
    (report) => report.status === "resolved" || report.status === "closed",
  );
  const nearby = reports
    .filter((report) => report.reporterId !== viewer.userId)
    .slice(0, 4);
  const firstName = viewer.fullName.split(" ")[0];

  return (
    <div className="mx-auto w-full max-w-[1180px] px-4 pb-4 pt-4 sm:px-6 sm:py-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[23px] font-extrabold leading-7 tracking-tight text-slate-900 sm:text-[20px] sm:leading-6">
            Kumusta, {firstName}.
          </h1>
          <p className="mt-1 text-[12px] leading-5 text-slate-500 sm:mt-0.5 sm:text-[11.5px]">
            File a sumbong, then follow every step of the response here.
          </p>
        </div>
        <Link
          href="/reports/submit"
          className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#2563eb] px-5 text-[12.5px] font-bold text-white shadow-[0_10px_24px_-12px_rgba(37,99,235,0.85)] transition hover:bg-blue-700 active:scale-[0.99] sm:w-auto"
        >
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          File a sumbong
        </Link>
      </header>

      <div className="mt-3">
        <BarangaySetting
          mode={viewer.barangayId ? "inline" : "card"}
          barangays={barangays}
          currentBarangayId={viewer.barangayId}
          currentLabel={viewer.barangayName}
        />
      </div>

      <dl className="mt-3 grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {[
          {
            label: "Open cases",
            value: open.length,
            icon: Clock3,
            tone: "text-amber-600",
          },
          {
            label: "Resolved",
            value: closed.length,
            icon: CheckCircle2,
            tone: "text-emerald-600",
          },
          {
            label: "Total filed",
            value: mine.length,
            icon: FileText,
            tone: "text-blue-600",
          },
        ].map(({ label, value, icon: Icon, tone }) => (
          <div key={label} className="px-3 py-3 sm:px-4">
            <dt className="flex min-h-6 items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.04em] text-slate-500 sm:tracking-[0.1em]">
              <Icon className={`hidden h-3 w-3 shrink-0 sm:block ${tone}`} />
              {/* Wrap rather than truncate: three cells at phone width cannot
                  hold a tracked label like "Open cases" on one line. */}
              <span className="min-w-0 leading-3">{label}</span>
            </dt>
            <dd className="mt-1 text-[20px] font-extrabold leading-6 text-slate-900 sm:text-[22px] sm:leading-7">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div
        className={`mt-3 grid gap-3 ${
          nearby.length > 0 ? "lg:grid-cols-[minmax(0,1fr)_300px]" : ""
        }`}
      >
        <section className="min-w-0 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-[12.5px] font-bold text-slate-900">
              Your cases
            </h2>
            <Link
              href="/reports"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-700 hover:text-blue-800"
            >
              All reports
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          {mine.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <FileText className="mx-auto h-5 w-5 text-slate-300" />
              <p className="mt-2 text-[12px] font-semibold text-slate-700">
                You have not filed a sumbong yet
              </p>
              <p className="mx-auto mt-1 max-w-xs text-[10.5px] leading-5 text-slate-500">
                Report a flooded street, a broken light, or a sanitation
                concern and the barangay desk will pick it up.
              </p>
              <Link
                href="/reports/submit"
                className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700"
              >
                <Plus className="h-3 w-3" />
                File your first sumbong
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {mine.slice(0, 8).map((report) => (
                <li key={report.id}>
                  <Link
                    href={`/reports/${report.id}`}
                    className="flex items-start gap-3 px-4 py-3 transition hover:bg-slate-50"
                  >
                    <span
                      className={`mt-0.5 rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
                        STATUS_PILL[report.status]
                      }`}
                    >
                      {STATUS_LABELS[report.status]}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-semibold text-slate-900">
                        {report.title}
                      </span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[10.5px] text-slate-500">
                        <span className="font-mono">{ticketRef(report.id)}</span>
                        <span className="text-slate-300">·</span>
                        <span>{CATEGORY_LABELS[report.category]}</span>
                        <span className="text-slate-300">·</span>
                        <span>{relativeTime(report.updatedAt)}</span>
                      </span>
                    </span>
                    <ArrowRight className="mt-1 h-3.5 w-3.5 shrink-0 text-slate-300" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {nearby.length > 0 && (
          <aside className="min-w-0">
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[10.5px] font-bold text-slate-800">
                <MapPin className="h-3.5 w-3.5 text-blue-600" />
                Nearby reports
              </p>
              <ul className="mt-2 space-y-2">
                {nearby.map((report) => (
                  <li key={report.id}>
                    <Link
                      href={`/reports/${report.id}`}
                      className="block rounded-lg border border-slate-100 px-2.5 py-2 transition hover:border-blue-200 hover:bg-blue-50/40"
                    >
                      <span className="block truncate text-[10.5px] font-semibold text-slate-800">
                        {report.title}
                      </span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                        <span
                          className={`rounded border px-1 py-0.5 font-semibold ${
                            STATUS_PILL[report.status]
                          }`}
                        >
                          {STATUS_LABELS[report.status]}
                        </span>
                        {report.barangayName ?? "Citywide"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        )}
      </div>
    </div>
  );
}
