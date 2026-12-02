import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";

export const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  electricity: "Electricity",
  flooding: "Flooding & Drainage",
  illegal_logging: "Illegal Logging",
  water_supply: "Water Supply",
  road_damage: "Road Damage",
  waste_management: "Health & Sanitation",
  public_safety: "Peace & Order / Safety",
  noise_complaint: "Noise Complaint",
  infrastructure: "Infrastructure & Utilities",
  other: "Other / Requests",
};

export const PRIORITY_LABELS: Record<ComplaintPriority, string> = {
  critical: "Critical",
  high: "High",
  normal: "Routine",
  low: "Low",
};

export const STATUS_LABELS: Record<ComplaintStatus, string> = {
  pending: "Pending review",
  in_review: "Needs review",
  assigned: "Assigned",
  in_progress: "In progress",
  resolved: "Resolved",
  closed: "Closed",
};

export const COMPLAINT_STATUSES: ComplaintStatus[] = [
  "pending",
  "in_review",
  "assigned",
  "in_progress",
  "resolved",
  "closed",
];

export const COMPLAINT_PRIORITIES: ComplaintPriority[] = [
  "critical",
  "high",
  "normal",
  "low",
];

export const COMPLAINT_CATEGORIES = Object.keys(
  CATEGORY_LABELS,
) as ComplaintCategory[];

/** Reports at or below this AI certainty are flagged for manual review. */
export const AI_MANUAL_REVIEW_CONFIDENCE = 0.75;

export type DetectedLanguage =
  | "hiligaynon"
  | "filipino"
  | "english"
  | "mixed";

export const LANGUAGE_LABELS: Record<DetectedLanguage, string> = {
  hiligaynon: "Hiligaynon",
  filipino: "Filipino",
  english: "English",
  mixed: "Mixed language",
};

export const PRIORITY_PILL: Record<ComplaintPriority, string> = {
  critical: "border-red-400 bg-red-100 text-red-700 font-bold",
  high: "border-amber-400 bg-amber-100 text-amber-800 font-bold",
  normal: "border-blue-300 bg-blue-100 text-blue-700 font-semibold",
  low: "border-emerald-300 bg-emerald-100 text-emerald-700",
};

export const STATUS_PILL: Record<ComplaintStatus, string> = {
  pending: "border-amber-200 bg-amber-50 text-amber-800",
  in_review: "border-amber-200 bg-amber-50 text-amber-800",
  assigned: "border-blue-200 bg-blue-50 text-blue-700",
  in_progress: "border-blue-200 bg-blue-50 text-blue-700",
  resolved: "border-emerald-200 bg-emerald-50 text-emerald-700",
  closed: "border-slate-200 bg-slate-100 text-slate-600",
};

/** Statuses that mean a ticket has left triage for a committee. */
export const DISPATCHED_STATUSES: ComplaintStatus[] = [
  "assigned",
  "in_progress",
  "resolved",
  "closed",
];

/** Still waiting for a first triage decision. */
export function isInTriage(status: ComplaintStatus): boolean {
  return status === "pending" || status === "in_review";
}

/** Approved and dispatched, or already beyond that point. */
export function isDispatched(status: ComplaintStatus): boolean {
  return DISPATCHED_STATUSES.includes(status);
}

export const PRIORITY_RANK: Record<ComplaintPriority, number> = {
  critical: 4,
  high: 3,
  normal: 2,
  low: 1,
};
