import { Suspense } from "react";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import {
  ArrowLeft,
  Clock,
  ImageIcon,
  MapPin,
  ShieldCheck,
  User,
} from "lucide-react";
import { PageSkeleton } from "@/components/skeletons";
import { ReportLocationMap } from "@/components/report-location-map";
import { incidentPoint } from "@/lib/map-points";
import { getReportDetail, getViewer } from "@/lib/reports";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  PRIORITY_PILL,
  STATUS_LABELS,
  STATUS_PILL,
} from "@/lib/report-labels";
import { relativeTime, ticketRef, timestamp } from "@/lib/format";

export default function ReportDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageSkeleton variant="detail" />}>
      <ReportDetailContent params={params} />
    </Suspense>
  );
}

async function ReportDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();

  const { id } = await params;
  const viewer = await getViewer();
  if (!viewer) redirect(`/auth/login?next=/reports/${id}`);

  const report = await getReportDetail(id);
  if (!report) notFound();

  const isStaff = viewer.role !== "citizen";
  const isOwner = report.reporterId === viewer.userId;
  const backHref = isStaff ? "/government" : "/reports";

  // Exact GPS when the resident shared it, otherwise the barangay centre the
  // map already uses for that report, so every report has a pin.
  const pin = incidentPoint(
    report,
    report.barangayId
      ? [
          {
            id: report.barangayId,
            name: report.barangayName ?? "",
            latitude: report.barangayLatitude,
            longitude: report.barangayLongitude,
          },
        ]
      : [],
  );
  const mapApiKey =
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    null;
  const pinColor =
    report.status === "resolved" || report.status === "closed"
      ? "#10B981"
      : report.priority === "critical"
        ? "#EF4444"
        : report.priority === "high"
          ? "#F59E0B"
          : "#2563EB";

  return (
    <div className="mx-auto w-full max-w-[1040px] px-4 py-5 sm:px-6">
      <Link
        href={backHref}
        className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold text-slate-500 transition hover:text-slate-800"
      >
        <ArrowLeft className="h-3 w-3" />
        {isStaff ? "Back to triage queue" : "Back to community reports"}
      </Link>

      <div className="mt-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white">
            {ticketRef(report.id)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${
              PRIORITY_PILL[report.priority]
            }`}
          >
            {PRIORITY_LABELS[report.priority].toUpperCase()}
          </span>
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
              STATUS_PILL[report.status]
            }`}
          >
            {STATUS_LABELS[report.status]}
          </span>
          {isOwner && (
            <span className="rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
              Your report
            </span>
          )}
        </div>

        <h1 className="mt-2 text-[17px] font-extrabold leading-6 tracking-tight text-slate-900">
          {report.title}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[10.5px] text-slate-500">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3 w-3 text-slate-400" />
            <span className="font-medium text-slate-700">{report.address}</span>
          </span>
          <span className="text-slate-300">·</span>
          <span>{report.barangayName ?? "Barangay not set"}</span>
          <span className="text-slate-300">·</span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3 w-3 text-slate-400" />
            Filed {relativeTime(report.createdAt)}
          </span>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-3 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-3">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Resident message
            </p>
            <p className="mt-2 text-[12.5px] leading-[1.65] text-slate-800">
              &ldquo;{report.description}&rdquo;
            </p>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <MapPin className="h-3 w-3" />
                Report location
              </p>
              <span className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                {pin.located ? "Exact GPS" : "Barangay centre"}
              </span>
            </div>
            <div className="mt-2 h-48 overflow-hidden rounded-lg border border-slate-200">
              <ReportLocationMap
                apiKey={mapApiKey}
                latitude={pin.latitude}
                longitude={pin.longitude}
                color={pinColor}
                label={report.address}
              />
            </div>
            <p className="mt-2 text-[10px] leading-4 text-slate-500">
              <span className="font-mono">
                {pin.latitude.toFixed(5)}, {pin.longitude.toFixed(5)}
              </span>
              {report.barangayName ? ` · ${report.barangayName}` : ""}
              {pin.located
                ? ""
                : " · no GPS fix, pinned at the barangay centre"}
            </p>
          </section>

          {report.images.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <ImageIcon className="h-3 w-3" />
                Attached evidence
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {report.images.map((image) =>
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
                        className="h-32 w-full object-cover"
                      />
                    </a>
                  ) : null,
                )}
              </div>
            </section>
          )}

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Case timeline
            </p>
            <ol className="mt-3 space-y-3">
              <li className="flex gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-slate-800">
                    Report filed by {report.reporterName}
                  </p>
                  <p className="mt-0.5 text-[10.5px] text-slate-400">
                    {timestamp(report.createdAt)}
                  </p>
                </div>
              </li>

              {report.updates.map((update) => (
                <li key={update.id} className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                  <div className="min-w-0">
                    <p className="text-[11px] leading-5 text-slate-700">
                      {update.message}
                    </p>
                    <p className="mt-0.5 text-[10.5px] text-slate-400">
                      {update.authorName} · {timestamp(update.createdAt)}
                      {update.status ? ` · ${STATUS_LABELS[update.status]}` : ""}
                    </p>
                  </div>
                </li>
              ))}

              {report.updates.length === 0 && (
                <li className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-2.5 text-[10.5px] text-slate-500">
                  No staff updates yet. The barangay office has been notified and
                  will post an update here once the case is triaged.
                </li>
              )}
            </ol>
          </section>
        </div>

        <aside className="min-w-0 space-y-3">
          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Case details
            </p>
            <dl className="mt-2 space-y-2 text-[10.5px]">
              {[
                ["Status", STATUS_LABELS[report.status]],
                ["Priority", PRIORITY_LABELS[report.priority]],
                ["Category", CATEGORY_LABELS[report.category]],
                ["Barangay", report.barangayName ?? "Not set"],
                ["Last update", relativeTime(report.updatedAt)],
              ].map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-2">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="max-w-[60%] text-right font-semibold text-slate-800">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 flex items-center gap-1.5 border-t border-slate-100 pt-2 text-[10.5px] text-slate-500">
              <User className="h-3 w-3 text-slate-400" />
              Filed by {report.reporterName}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="flex items-center gap-1.5 text-[10px] font-bold text-slate-800">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              What happens next
            </p>
            <ol className="mt-2 space-y-2 text-[10px] leading-4 text-slate-600">
              <li>
                <span className="font-semibold text-slate-800">1. Triage.</span>{" "}
                The barangay desk verifies the details and sets urgency.
              </li>
              <li>
                <span className="font-semibold text-slate-800">2. Dispatch.</span>{" "}
                The right committee is assigned and given a response target.
              </li>
              <li>
                <span className="font-semibold text-slate-800">3. Resolution.</span>{" "}
                Updates appear on this timeline until the case is resolved.
              </li>
            </ol>
          </section>

          {isStaff && (
            <Link
              href="/government"
              className="inline-flex h-9 w-full items-center justify-center rounded-lg bg-[#2563eb] text-[10.5px] font-bold text-white transition hover:bg-blue-700"
            >
              Open triage queue
            </Link>
          )}
        </aside>
      </div>
    </div>
  );
}
