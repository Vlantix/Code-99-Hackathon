import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";

export type LatLng = { latitude: number; longitude: number };

export type MapIncident = {
  id: string;
  title: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  address: string;
  barangayName: string | null;
  latitude: number;
  longitude: number;
  /** False when the pin was inferred from the barangay instead of a real fix. */
  located: boolean;
  createdAt: string;
  /** Master ticket id when the AI merged this report as a duplicate. */
  duplicateOf: string | null;
};

type ReportLike = {
  id: string;
  title: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  status: ComplaintStatus;
  address: string;
  barangayId: string | null;
  barangayName: string | null;
  createdAt: string;
  latitude?: number | null;
  longitude?: number | null;
  duplicateOf?: string | null;
};

type BarangayLike = {
  id: string;
  name: string;
  city?: string | null;
  latitude: number | null;
  longitude: number | null;
};

/** Iloilo City proper, used only when a barangay has no coordinates yet. */
export const CITY_CENTRE: LatLng = {
  latitude: 10.6926464,
  longitude: 122.5736774,
};

/**
 * Centroids for the demo barangays. These are only a fallback: as soon as an
 * administrator geocodes a barangay in Staff Accounts, the stored coordinates
 * take precedence everywhere.
 */
const DEMO_CENTROIDS: Record<string, LatLng> = {
  hughes: { latitude: 10.689947, longitude: 122.576405 },
  "general hughes": { latitude: 10.689947, longitude: 122.576405 },
  "general hughes-montes": { latitude: 10.689947, longitude: 122.576405 },
  jaro: { latitude: 10.7244, longitude: 122.55733 },
  "jaro hall": { latitude: 10.7244, longitude: 122.55733 },
};

function normaliseName(name: string): string {
  return name
    .toLowerCase()
    .replace(/\((.*?)\)/g, " ")
    .replace(/^(barangay|baranggay|brgy\.?)\s+/, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function centroidForName(name: string | null | undefined): LatLng | null {
  if (!name) return null;
  return DEMO_CENTROIDS[normaliseName(name)] ?? null;
}

/** The best known centre for a barangay: stored coordinates, then the seed. */
export function barangayAnchor(
  name: string | null | undefined,
  coords?: { latitude: number | null; longitude: number | null } | null,
): LatLng {
  if (
    coords &&
    typeof coords.latitude === "number" &&
    typeof coords.longitude === "number"
  ) {
    return { latitude: coords.latitude, longitude: coords.longitude };
  }

  return centroidForName(name) ?? CITY_CENTRE;
}

/** Deterministic 0..1 value from a string, so a report always lands in place. */
function hashUnit(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) / 4294967295;
}

/**
 * Scatter a point around an anchor, deterministically, so tickets filed without
 * GPS still spread across their barangay instead of stacking on one pixel.
 */
export function offsetPoint(anchor: LatLng, seed: string, radiusKm = 0.35): LatLng {
  const angle = hashUnit(`${seed}:angle`) * Math.PI * 2;
  const distance = (0.2 + hashUnit(`${seed}:radius`) * 0.8) * radiusKm;
  const latDelta = (distance / 111.32) * Math.cos(angle);
  const lngDelta =
    (distance / (111.32 * Math.max(0.2, Math.cos((anchor.latitude * Math.PI) / 180)))) *
    Math.sin(angle);

  return {
    latitude: Number((anchor.latitude + latDelta).toFixed(6)),
    longitude: Number((anchor.longitude + lngDelta).toFixed(6)),
  };
}

/** True when the row carries a usable fix. */
export function hasCoordinates(report: {
  latitude?: number | null;
  longitude?: number | null;
}): report is { latitude: number; longitude: number } {
  return (
    typeof report.latitude === "number" &&
    typeof report.longitude === "number" &&
    Number.isFinite(report.latitude) &&
    Number.isFinite(report.longitude)
  );
}

/** Where a single report belongs on the map, with or without real GPS. */
export function incidentPoint(
  report: ReportLike,
  barangays: BarangayLike[] = [],
): { latitude: number; longitude: number; located: boolean } {
  if (hasCoordinates(report)) {
    return {
      latitude: report.latitude,
      longitude: report.longitude,
      located: true,
    };
  }

  const barangay = report.barangayId
    ? barangays.find((option) => option.id === report.barangayId)
    : undefined;
  const anchor = barangayAnchor(report.barangayName ?? barangay?.name, barangay);

  return { ...offsetPoint(anchor, report.id), located: false };
}

/** Map-ready incidents for the live map, newest first. */
export function toMapIncidents(
  reports: ReportLike[],
  barangays: BarangayLike[] = [],
): MapIncident[] {
  return reports.map((report) => {
    const point = incidentPoint(report, barangays);
    return {
      id: report.id,
      title: report.title,
      category: report.category,
      priority: report.priority,
      status: report.status,
      address: report.address,
      barangayName: report.barangayName,
      latitude: point.latitude,
      longitude: point.longitude,
      located: point.located,
      createdAt: report.createdAt,
      duplicateOf: report.duplicateOf ?? null,
    };
  });
}
