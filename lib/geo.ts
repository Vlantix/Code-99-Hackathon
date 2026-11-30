export type GeoPoint = {
  latitude: number | null;
  longitude: number | null;
};

/** Great-circle distance in kilometres. */
export function distanceKm(a: GeoPoint, b: GeoPoint): number | null {
  if (
    a.latitude === null ||
    a.longitude === null ||
    b.latitude === null ||
    b.longitude === null
  ) {
    return null;
  }

  const earthRadiusKm = 6371;
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const lat1 = toRadians(a.latitude);
  const lat2 = toRadians(b.latitude);

  const haversine =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;

  return 2 * earthRadiusKm * Math.asin(Math.sqrt(haversine));
}

/** Closest option that actually has coordinates, with its distance. */
export function nearestOption<T extends GeoPoint>(
  origin: GeoPoint,
  options: T[],
): { option: T; km: number } | null {
  let best: { option: T; km: number } | null = null;

  for (const option of options) {
    const km = distanceKm(origin, option);
    if (km === null) continue;
    if (!best || km < best.km) best = { option, km };
  }

  return best;
}

/**
 * Reuse a location permission the resident already granted. Never prompts, so
 * filing a report stays a single tap; returns null when nothing is available.
 */
export async function getGrantedBrowserPosition(): Promise<GeoPoint | null> {
  if (typeof navigator === "undefined" || !navigator.permissions) return null;

  try {
    const status = await navigator.permissions.query({
      name: "geolocation" as PermissionName,
    });
    if (status.state !== "granted") return null;
    return await getBrowserPosition();
  } catch {
    return null;
  }
}

/** Wrap the browser geolocation API in a promise with a friendly timeout. */
export function getBrowserPosition(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(new Error("This browser cannot share your location."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      () => reject(new Error("Could not read your location.")),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  });
}
