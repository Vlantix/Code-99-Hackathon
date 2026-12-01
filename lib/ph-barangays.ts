import type { GeoPoint } from "./geo";
import rows from "./data/ph-barangays.json";

/**
 * The national barangay directory, built from faeldon/philippines-json-maps
 * (PSGC 3Q 2026): one centroid and area per barangay, 42k rows in ~3 MB.
 *
 * It is compiled into the server bundle on purpose: detection then needs no
 * database table, no extra API and no network call, and it works even when the
 * project's own `barangays` table only holds the barangays an administrator has
 * configured so far.
 */
export type PhBarangay = {
  psgc: string;
  name: string;
  municipality: string;
  province: string;
  latitude: number;
  longitude: number;
  areaKm2: number;
};

type Row = [string, string, string, string, number, number, number];

let directory: PhBarangay[] | null = null;

export function phBarangays(): PhBarangay[] {
  if (!directory) {
    directory = (rows as unknown as Row[]).map(
      ([psgc, name, municipality, province, latitude, longitude, areaKm2]) => ({
        psgc,
        name,
        municipality,
        province,
        latitude,
        longitude,
        areaKm2,
      }),
    );
  }
  return directory;
}

export type BarangayMatch = {
  barangay: PhBarangay;
  km: number;
  /** True when the point falls inside the barangay's approximate extent. */
  inside: boolean;
};

/**
 * The barangay most likely to contain a point.
 *
 * A centroid alone is ambiguous near borders, so every barangay also carries an
 * approximate radius from its area. A barangay whose extent covers the point
 * wins over a neighbour that merely has a closer centroid; otherwise the nearest
 * centroid is used, and only within `maxKm`.
 */
export function locateBarangay(
  point: GeoPoint,
  maxKm = 15,
): BarangayMatch | null {
  const { latitude, longitude } = point;
  if (
    typeof latitude !== "number" ||
    typeof longitude !== "number" ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude)
  ) {
    return null;
  }

  // One degree of latitude is ~110.6 km everywhere, so anything outside this
  // window cannot be within maxKm and is skipped without trigonometry.
  const latWindow = maxKm / 110.57;
  let containing: BarangayMatch | null = null;
  let nearest: BarangayMatch | null = null;

  for (const barangay of phBarangays()) {
    if (Math.abs(barangay.latitude - latitude) > latWindow) continue;

    const km = greatCircleKm(
      latitude,
      longitude,
      barangay.latitude,
      barangay.longitude,
    );
    if (km > maxKm) continue;

    if (!nearest || km < nearest.km) {
      nearest = { barangay, km, inside: false };
    }

    const radiusKm = Math.sqrt(Math.max(barangay.areaKm2, 0.5) / Math.PI);
    if (km <= radiusKm && (!containing || km < containing.km)) {
      containing = { barangay, km, inside: true };
    }
  }

  return containing ?? nearest;
}

function greatCircleKm(
  latitudeA: number,
  longitudeA: number,
  latitudeB: number,
  longitudeB: number,
) {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRadians(latitudeB - latitudeA);
  const dLon = toRadians(longitudeB - longitudeA);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(latitudeA)) *
      Math.cos(toRadians(latitudeB)) *
      Math.sin(dLon / 2) ** 2;
  return 2 * earthRadiusKm * Math.asin(Math.sqrt(a));
}

/** "Barangay Bonifacio, Tanza, Cavite" for display and provisioning. */
export function phBarangayLabel(barangay: PhBarangay) {
  return `Barangay ${barangay.name}, ${barangay.municipality}, ${barangay.province}`;
}
