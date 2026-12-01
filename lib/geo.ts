export type GeoPoint = {
  latitude: number | null;
  longitude: number | null;
};

/**
 * Beyond this distance the closest configured barangay is not evidence of the
 * barangay you are in: a resident in an unconfigured barangay would otherwise
 * be matched to a barangay tens of kilometres away.
 */
export const MAX_BARANGAY_MATCH_KM = 12;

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

export type GeoFailureReason =
  | "denied"
  | "preview"
  | "unavailable"
  | "timeout"
  | "insecure"
  | "unsupported";

/** A geolocation failure with enough detail for the UI to explain the fix. */
export class GeoPermissionError extends Error {
  readonly reason: GeoFailureReason;

  constructor(reason: GeoFailureReason, message: string) {
    super(message);
    this.name = "GeoPermissionError";
    this.reason = reason;
  }
}

/**
 * True when the page is inside an iframe, where the browser withholds
 * geolocation unless the embedding page allows it. A top-level page is never
 * treated as blocked up front: the Permissions-Policy header for this app now
 * permits geolocation for its own origin, so a real attempt decides.
 */
export function isEmbeddedFrame() {
  if (typeof window === "undefined") return false;
  try {
    return window.top !== window.self;
  } catch {
    // Cross-origin frame: we cannot inspect the parent, so assume embedded.
    return true;
  }
}

export function currentOrigin() {
  return typeof window === "undefined" ? "" : window.location.origin;
}

/** Wrap the browser geolocation API in a promise with a friendly timeout. */
export function getBrowserPosition(): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      reject(
        new GeoPermissionError(
          "unsupported",
          "This browser cannot share your location.",
        ),
      );
      return;
    }
    if (typeof window !== "undefined" && !window.isSecureContext) {
      reject(
        new GeoPermissionError(
          "insecure",
          "Location needs HTTPS or localhost. Open the app at http://localhost:3000 and try again.",
        ),
      );
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) =>
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }),
      (error) => {
        const origin = currentOrigin();
        // Chrome reports a Permissions-Policy block (iframe or the desktop
        // app's preview window) as PERMISSION_DENIED with this message.
        const policyBlocked = /permissions policy|disabled in this document/i.test(
          error.message ?? "",
        );

        if (error.code === error.PERMISSION_DENIED) {
          reject(
            policyBlocked || isEmbeddedFrame()
              ? new GeoPermissionError(
                  "preview",
                  `This page's window blocks location (browsers disable it inside an embedded frame), so the site permission cannot enable it. Open ${origin} in a normal browser tab and try again.`,
                )
              : new GeoPermissionError(
                  "denied",
                  `Your browser is blocking location for ${origin}. Allow location for this exact address, then try again.`,
                ),
          );
          return;
        }

        reject(
          error.code === error.POSITION_UNAVAILABLE
            ? new GeoPermissionError(
                "unavailable",
                "Your browser could not get a location fix. Turn on location services and try again.",
              )
            : new GeoPermissionError(
                "timeout",
                "Reading your location took too long. Try again, or set the barangay by name.",
              ),
        );
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 },
    );
  });
}
