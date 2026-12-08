import { createClient } from "@/lib/supabase/server";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
  Json,
  UserRole,
} from "@/lib/supabase/database.types";

export {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
  COMPLAINT_STATUSES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_CATEGORIES,
  DISPATCHED_STATUSES,
  isInTriage,
  isDispatched,
} from "@/lib/report-labels";

import {
  COMPLAINT_PRIORITIES,
  isDispatched,
  isInTriage,
  type DetectedLanguage,
} from "@/lib/report-labels";

export type Viewer = {
  userId: string;
  email: string | null;
  fullName: string;
  initials: string;
  role: UserRole;
  barangayId: string | null;
  barangayName: string | null;
};

export type ReportSummary = {
  id: string;
  reporterId: string | null;
  reporterName: string;
  title: string;
  description: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  address: string;
  latitude: number | null;
  longitude: number | null;
  barangayId: string | null;
  barangayName: string | null;
  duplicateOf: string | null;
  aiConfidence: number | null;
  createdAt: string;
  updatedAt: string;
};

export type ReportUpdate = {
  id: string;
  message: string;
  status: ComplaintStatus | null;
  isPublic: boolean;
  createdAt: string;
  authorName: string;
};

export type ReportAiAnalysis = {
  confidence: number | null;
  language: DetectedLanguage | null;
  department: string | null;
  summary: string | null;
  reply: string | null;
  suggestedPriority: ComplaintPriority | null;
  needsManualReview: boolean;
  source: string | null;
  model: string | null;
  error: string | null;
};

export type ReportDetail = ReportSummary & {
  /** Stored barangay coordinates, used to pin a report that has no GPS fix. */
  barangayLatitude: number | null;
  barangayLongitude: number | null;
  images: { path: string; url: string | null }[];
  updates: ReportUpdate[];
  aiConfidence: number | null;
  aiAnalysis: ReportAiAnalysis;
};

export type BarangayOption = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

/**
 * Active barangays with map coordinates, for pickers and nearest-match.
 * Selects `*` so the query still works before the geo migration is applied;
 * coordinates then simply come back null and GPS matching is skipped.
 */
export async function listActiveBarangays(): Promise<BarangayOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("barangays")
    .select("*")
    .eq("is_active", true)
    .order("name");

  if (error) {
    console.error("Could not load barangays:", error.message);
    return [];
  }

  return (data ?? []).map((barangay) => ({
    id: barangay.id,
    name: barangay.name,
    city: barangay.city,
    latitude: barangay.latitude ?? null,
    longitude: barangay.longitude ?? null,
  }));
}

export function initialsFor(value: string): string {
  const parts = value
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .map((part) => part[0]);

  return (parts.slice(0, 2).join("") || "U").toUpperCase();
}

export function barangayLabel(
  barangay: { name: string; city: string | null } | null | undefined,
): string | null {
  if (!barangay) return null;
  return barangay.city
    ? `Brgy. ${barangay.name} (${barangay.city})`
    : `Brgy. ${barangay.name}`;
}

const DETECTED_LANGUAGES: DetectedLanguage[] = [
  "hiligaynon",
  "filipino",
  "english",
  "mixed",
];

/** Read the AI pipeline's record out of the `ai_analysis` JSON column. */
export function parseAiAnalysis(
  value: Json | null | undefined,
): ReportAiAnalysis {
  const record =
    value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, Json | undefined>)
      : {};

  const text = (key: string) => {
    const entry = record[key];
    return typeof entry === "string" && entry.trim().length > 0
      ? entry.trim()
      : null;
  };

  const confidence = record.confidence;
  const language = text("language");
  const priority = text("priority");

  return {
    confidence:
      typeof confidence === "number" && Number.isFinite(confidence)
        ? confidence
        : null,
    language:
      language && DETECTED_LANGUAGES.includes(language as DetectedLanguage)
        ? (language as DetectedLanguage)
        : null,
    department: text("department"),
    summary: text("summary"),
    reply: text("reply"),
    suggestedPriority:
      priority && (COMPLAINT_PRIORITIES as string[]).includes(priority)
        ? (priority as ComplaintPriority)
        : null,
    needsManualReview: record.needs_manual_review === true,
    source: text("source"),
    model: text("model"),
    error: text("error"),
  };
}

/** Signed-in user plus their role and barangay assignment. */
export async function getViewer(): Promise<Viewer | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role, barangay_id")
    .eq("id", user.id)
    .maybeSingle();

  let barangayName: string | null = null;
  if (profile?.barangay_id) {
    const { data: barangay } = await supabase
      .from("barangays")
      .select("name, city")
      .eq("id", profile.barangay_id)
      .maybeSingle();
    barangayName = barangayLabel(barangay);
  }

  const fullName =
    profile?.full_name?.trim() ||
    user.email?.split("@")[0] ||
    "eSumbong member";

  return {
    userId: user.id,
    email: user.email ?? null,
    fullName,
    initials: initialsFor(fullName),
    role: profile?.role ?? "citizen",
    barangayId: profile?.barangay_id ?? null,
    barangayName,
  };
}

/** Shown to residents in place of a reporter's name. */
export const ANONYMOUS_REPORTER = "Anonymous Citizen";

/**
 * Only staff may learn who filed a report. Everyone else, including the
 * reporter's fellow residents, sees an anonymous ticket.
 */
export function canSeeReporterIdentity(viewer: Viewer | null): boolean {
  return viewer?.role === "admin" || viewer?.role === "barangay_official";
}

function normaliseBarangayName(name: string): string {
  return name
    .toLowerCase()
    .split(",")
    .map((part) => part.trim().replace(/^(barangay|brgy\.?)\s*/, ""))
    .join(",");
}

/**
 * Reports visible to the current user. Row-level security already scopes this:
 * citizens see citywide reports, officials only their barangay, admins all.
 */
export async function listReports(
  options: { limit?: number; barangayId?: string | null } = {},
): Promise<ReportSummary[]> {
  const supabase = await createClient();
  let query = supabase
    .from("complaints")
    .select(
      "id, title, description, category, priority, status, address, latitude, longitude, barangay, barangay_id, duplicate_of, ai_analysis, created_at, updated_at",
    )
    .order("created_at", { ascending: false })
    .limit(options.limit ?? 200);

  // Barangay officers only ever see their own queue; admins stay citywide.
  if (options.barangayId) {
    query = query.eq("barangay_id", options.barangayId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Could not load reports:", error.message);
    return [];
  }

  const rows = data ?? [];
  if (rows.length === 0) return [];

  const viewer = await getViewer();
  const showReporter = canSeeReporterIdentity(viewer);
  const { data: visibleReporterRows, error: reporterIdsError } = await supabase.rpc(
    "visible_reporter_ids",
    { target_report_ids: rows.map((row) => row.id) },
  );
  if (reporterIdsError) {
    console.error("Could not load report ownership:", reporterIdsError.message);
  }
  const reporterIdsByReport = new Map(
    (visibleReporterRows ?? []).map((row) => [row.report_id, row.reporter_id]),
  );
  const reporterIds = showReporter
    ? [...new Set(reporterIdsByReport.values())]
    : [];
  const barangayIds = [
    ...new Set(rows.map((row) => row.barangay_id).filter((id): id is string => Boolean(id))),
  ];

  const [profilesResult, barangaysResult] = await Promise.all([
    // Never fetch reporter profiles for residents: the name must not leave the
    // server for anyone outside the responder roles.
    showReporter
      ? supabase.from("profiles").select("id, full_name").in("id", reporterIds)
      : Promise.resolve({ data: [], error: null }),
    barangayIds.length > 0
      ? supabase.from("barangays").select("id, name, city").in("id", barangayIds)
      : Promise.resolve({ data: [], error: null }),
  ]);

  const reporterNames = new Map(
    (profilesResult.data ?? []).map((profile) => [profile.id, profile.full_name]),
  );
  const barangayNames = new Map<string, string>();
  for (const barangay of barangaysResult.data ?? []) {
    const label = barangayLabel(barangay);
    if (label) barangayNames.set(barangay.id, label);
  }

  return rows.map((row) => {
    const reporterId = reporterIdsByReport.get(row.id) ?? null;
    return {
      id: row.id,
      reporterId,
      reporterName:
        showReporter && reporterId
          ? (reporterNames.get(reporterId) ?? "Resident")
          : ANONYMOUS_REPORTER,
      title: row.title,
      description: row.description,
      category: row.category,
      priority: row.priority,
      status: row.status,
      address: row.address,
      latitude: row.latitude ?? null,
      longitude: row.longitude ?? null,
      barangayId: row.barangay_id,
      barangayName:
        (row.barangay_id ? barangayNames.get(row.barangay_id) : null) ??
        row.barangay ??
        null,
      duplicateOf: row.duplicate_of,
      aiConfidence: parseAiAnalysis(row.ai_analysis).confidence,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  });
}

/** Single report with evidence links and the public update timeline. */
export async function getReportDetail(id: string): Promise<ReportDetail | null> {
  const supabase = await createClient();
  const { data: complaint, error } = await supabase
    .from("complaints")
    .select(
      "id, title, description, category, priority, status, address, latitude, longitude, barangay, barangay_id, duplicate_of, ai_analysis, created_at, updated_at, resolved_at",
    )
    .eq("id", id)
    .maybeSingle();

  if (error || !complaint) return null;

  const viewer = await getViewer();
  const showReporter = canSeeReporterIdentity(viewer);
  const { data: visibleReporterRows, error: reporterIdError } = await supabase.rpc(
    "visible_reporter_ids",
    { target_report_ids: [id] },
  );
  if (reporterIdError) {
    console.error("Could not load report ownership:", reporterIdError.message);
  }
  const reporterId = visibleReporterRows?.[0]?.reporter_id ?? null;
  const [reporterResult, barangayResult, imagesResult, updatesResult] =
    await Promise.all([
      showReporter && reporterId
        ? supabase
            .from("profiles")
            .select("full_name")
            .eq("id", reporterId)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      complaint.barangay_id
        ? supabase
            .from("barangays")
            .select("name, city, latitude, longitude")
            .eq("id", complaint.barangay_id)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      supabase
        .from("complaint_images")
        .select("storage_path")
        .eq("complaint_id", id),
      supabase
        .from("complaint_updates")
        .select("id, author_id, message, status, is_public, created_at")
        .eq("complaint_id", id)
        .order("created_at", { ascending: true }),
    ]);

  const imagePaths = (imagesResult.data ?? []).map((image) => image.storage_path);
  const signedUrls = new Map<string, string>();
  if (imagePaths.length > 0) {
    const { data: signed } = await supabase.storage
      .from("complaint-evidence")
      .createSignedUrls(imagePaths, 60 * 60);
    for (const item of signed ?? []) {
      if (item.path && item.signedUrl) {
        signedUrls.set(item.path, item.signedUrl);
      }
    }
  }

  const updates = updatesResult.data ?? [];
  const authorIds = [...new Set(updates.map((update) => update.author_id))];
  const authorNames =
    authorIds.length > 0
      ? new Map(
          (
            (
              await supabase
                .from("profiles")
                .select("id, full_name")
                .in("id", authorIds)
            ).data ?? []
          ).map((profile) => [profile.id, profile.full_name]),
        )
      : new Map<string, string>();

  const aiAnalysis = parseAiAnalysis(complaint.ai_analysis);

  return {
    id: complaint.id,
    reporterId,
    reporterName: showReporter
      ? (reporterResult.data?.full_name ?? "Resident")
      : ANONYMOUS_REPORTER,
    title: complaint.title,
    description: complaint.description,
    category: complaint.category,
    priority: complaint.priority,
    status: complaint.status,
    address: complaint.address,
    latitude: complaint.latitude ?? null,
    longitude: complaint.longitude ?? null,
    barangayId: complaint.barangay_id,
    barangayName:
      barangayLabel(barangayResult.data) ?? complaint.barangay ?? null,
    barangayLatitude: barangayResult.data?.latitude ?? null,
    barangayLongitude: barangayResult.data?.longitude ?? null,
    duplicateOf: complaint.duplicate_of,
    createdAt: complaint.created_at,
    updatedAt: complaint.updated_at,
    images: imagePaths.map((path) => ({
      path,
      url: signedUrls.get(path) ?? null,
    })),
    updates: updates.map((update) => ({
      id: update.id,
      message: update.message,
      status: update.status,
      isPublic: update.is_public,
      createdAt: update.created_at,
      authorName: authorNames.get(update.author_id) ?? "Barangay office",
    })),
    aiConfidence: aiAnalysis.confidence,
    aiAnalysis,
  };
}

/** Number of reports still awaiting first action, for the sidebar badge. */
export async function countNeedsReview(
  barangayId: string | null = null,
): Promise<number> {
  const supabase = await createClient();
  let query = supabase
    .from("complaints")
    .select("id", { count: "exact", head: true })
    .in("status", ["pending", "in_review"]);
  if (barangayId) query = query.eq("barangay_id", barangayId);
  const { count } = await query;

  return count ?? 0;
}

export type ScopeStats = {
  total: number;
  urgent: number;
  needsReview: number;
  resolved: number;
  dispatched: number;
  duplicates: number;
  duplicateClusters: number;
  avgResponseMinutes: number | null;
};

export async function getScopeStats(
  barangayId: string | null = null,
): Promise<ScopeStats> {
  const supabase = await createClient();
  let query = supabase
    .from("complaints")
    .select("id, status, priority, duplicate_of, created_at, resolved_at");
  if (barangayId) query = query.eq("barangay_id", barangayId);
  const { data } = await query;
  const rows = data ?? [];

  // A cluster counts once (by its master ticket) and only while that master is
  // still awaiting a dispatch decision, matching the Duplicate Clusters view.
  const statusById = new Map(rows.map((row) => [row.id, row.status]));
  const openClusters = new Set<string>();
  for (const row of rows) {
    if (!row.duplicate_of) continue;
    const masterStatus = statusById.get(row.duplicate_of);
    if (!masterStatus || isDispatched(masterStatus)) continue;
    openClusters.add(row.duplicate_of);
  }

  const answered = rows.filter(
    (row) =>
      row.resolved_at &&
      (row.status === "resolved" || row.status === "closed"),
  );
  const avgResponseMinutes =
    answered.length > 0
      ? Math.max(
          0,
          Math.round(
            answered.reduce(
              (total, row) =>
                total +
                (new Date(row.resolved_at as string).getTime() -
                  new Date(row.created_at).getTime()),
              0,
            ) /
              answered.length /
              60000,
          ),
        )
      : null;

  return {
    total: rows.length,
    urgent: rows.filter((row) => row.priority === "critical").length,
    needsReview: rows.filter((row) => isInTriage(row.status)).length,
    resolved: rows.filter(
      (row) => row.status === "resolved" || row.status === "closed",
    ).length,
    dispatched: rows.filter((row) => isDispatched(row.status)).length,
    duplicates: rows.filter((row) => row.duplicate_of).length,
    duplicateClusters: openClusters.size,
    avgResponseMinutes,
  };
}

/** True when the viewer may triage this report (admin, or official in scope). */
export function canManageReport(viewer: Viewer, report: ReportSummary): boolean {
  if (viewer.role === "admin") return true;
  if (viewer.role !== "barangay_official" || !viewer.barangayId) return false;
  if (report.barangayId) return report.barangayId === viewer.barangayId;

  const target = report.barangayName;
  if (!target || !viewer.barangayName) return false;
  return (
    normaliseBarangayName(target) === normaliseBarangayName(viewer.barangayName)
  );
}
