export type GeoPoint = {
  latitude: number | null;
  longitude: number | null;
};

/** A point that came from the device, with the radius the browser reported. */
export type LocatedPoint = GeoPoint & { accuracy?: number };

/**
 * Precision thresholds. A GNSS fix on a phone lands within a few metres, a
 * Wi-Fi/cell fix is commonly 50–500 m, and an OS "Approximate Location"
 * reading never gets better than a few kilometres.
 */
export const PRECISE_ACCURACY_METERS = 30;
export const APPROXIMATE_ACCURACY_METERS = 100;

/** How long the watcher may chase a precise fix before settling for its best. */
export const HIGH_ACCURACY_TIMEOUT_MS = 15_000;

/** "±12 m", "±340 m", "±2.4 km". */
export function formatAccuracy(meters: number): string {
  if (!Number.isFinite(meters)) return "unknown";
  if (meters >= 1000) return `±${(meters / 1000).toFixed(1)} km`;
  return `±${Math.max(1, Math.round(meters))} m`;
}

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

/** Turn a raw GeolocationPositionError into the app's explainable error. */
function toGeoPermissionError(
  error: GeolocationPositionError,
): GeoPermissionError {
  const origin = currentOrigin();
  // Chrome reports a Permissions-Policy block (iframe or the desktop app's
  // preview window) as PERMISSION_DENIED with this message.
  const policyBlocked = /permissions policy|disabled in this document/i.test(
    error.message ?? "",
  );

  if (error.code === error.PERMISSION_DENIED) {
    return policyBlocked || isEmbeddedFrame()
      ? new GeoPermissionError(
          "preview",
          `This page's window blocks location (browsers disable it inside an embedded frame), so the site permission cannot enable it. Open ${origin} in a normal browser tab and try again.`,
        )
      : new GeoPermissionError(
          "denied",
          `Your browser is blocking location for ${origin}. Allow location for this exact address, then try again.`,
        );
  }

  return error.code === error.POSITION_UNAVAILABLE
    ? new GeoPermissionError(
        "unavailable",
        "Your browser could not get a location fix. Turn on location services and try again.",
      )
    : new GeoPermissionError(
        "timeout",
        "Reading your location took too long. Try again, or set the barangay by name.",
      );
}

/**
 * A device fix plus the precision information the UI needs to explain it.
 * `accuracy` is the browser's own radius of uncertainty, in metres.
 */
export type GeoFix = {
  latitude: number;
  longitude: number;
  accuracy: number;
  /** No reading reached PRECISE_ACCURACY_METERS before the window closed. */
  isLowAccuracy: boolean;
  /** The best reading is wider than APPROXIMATE_ACCURACY_METERS. */
  isApproximate: boolean;
  /** Readings observed before the promise settled. */
  samples: number;
  timestamp: number;
};

export type GeoReadiness = {
  secureContext: boolean;
  supported: boolean;
  permission: PermissionState | "unknown";
  /** Safari throws when 'geolocation' is queried, so the prompt decides. */
  permissionQueryable: boolean;
};

/**
 * Inspect HTTPS + the permission state without triggering a prompt, so a
 * blocked site can explain itself before the user ever taps "Allow".
 */
export async function getGeoReadiness(): Promise<GeoReadiness> {
  const secureContext = typeof window !== "undefined" && window.isSecureContext;
  const supported =
    typeof navigator !== "undefined" && "geolocation" in navigator;

  let permission: PermissionState | "unknown" = "unknown";
  let permissionQueryable = false;

  if (typeof navigator !== "undefined" && navigator.permissions?.query) {
    try {
      const status = await navigator.permissions.query({
        name: "geolocation" as PermissionName,
      });
      permission = status.state;
      permissionQueryable = true;
    } catch {
      // Safari and several embedded webviews reject this query; ask anyway.
    }
  }

  return { secureContext, supported, permission, permissionQueryable };
}

export type HighAccuracyOptions = {
  /** Settle as soon as a reading is at least this precise (metres). */
  targetAccuracy?: number;
  /** Total window before the best reading is returned. */
  timeoutMs?: number;
  /** Called for every reading so the UI can show the fix sharpening. */
  onProgress?: (reading: {
    accuracy: number;
    bestAccuracy: number;
    samples: number;
  }) => void;
  /** Cancel an in-flight watch, e.g. when the dialog closes. */
  signal?: AbortSignal;
};

/**
 * Watch the device until it reports a genuinely precise fix.
 *
 * A single getCurrentPosition() call often resolves with a stale IP/cell fix
 * before the GNSS radio has warmed up, so this keeps the watch alive and
 * resolves the moment a reading is within `targetAccuracy` (30 m by default).
 * If the 15 s window closes first, the best reading collected is returned with
 * `isLowAccuracy: true` instead of throwing the work away.
 */
export function getHighAccuracyPosition(
  options: HighAccuracyOptions = {},
): Promise<GeoFix> {
  const targetAccuracy = options.targetAccuracy ?? PRECISE_ACCURACY_METERS;
  const timeoutMs = options.timeoutMs ?? HIGH_ACCURACY_TIMEOUT_MS;

  return new Promise<GeoFix>((resolve, reject) => {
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
    if (options.signal?.aborted) {
      reject(
        new GeoPermissionError("timeout", "The location request was cancelled."),
      );
      return;
    }

    let watchId: number | null = null;
    let best: GeoFix | null = null;
    let samples = 0;
    let settled = false;
    let lastError: GeoPermissionError | null = null;

    const onAbort = () => {
      fail(
        new GeoPermissionError("timeout", "The location request was cancelled."),
      );
    };

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
      clearTimeout(deadline);
      options.signal?.removeEventListener("abort", onAbort);
    };

    function settle(fix: GeoFix) {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(fix);
    }

    function fail(error: GeoPermissionError) {
      if (settled) return;
      settled = true;
      cleanup();
      reject(error);
    }

    // The window belongs to the promise, not to watchPosition: its own
    // `timeout` only bounds each individual attempt, and a phone still warming
    // up its GNSS radio would otherwise fail before it ever got a good fix.
    const deadline = setTimeout(() => {
      if (best) settle(best);
      else
        fail(
          lastError ??
            new GeoPermissionError(
              "timeout",
              "Reading your location took too long. Step outside or near a window and try again, or place the pin yourself.",
            ),
        );
    }, timeoutMs);

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        samples += 1;
        const accuracy = Number.isFinite(position.coords.accuracy)
          ? position.coords.accuracy
          : Number.POSITIVE_INFINITY;
        const fix: GeoFix = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy,
          isLowAccuracy: accuracy > targetAccuracy,
          isApproximate: accuracy >= APPROXIMATE_ACCURACY_METERS,
          samples,
          timestamp: position.timestamp,
        };

        if (!best || accuracy < best.accuracy) best = fix;
        options.onProgress?.({ accuracy, bestAccuracy: best.accuracy, samples });

        if (accuracy <= targetAccuracy) settle(fix);
      },
      (error) => {
        const mapped = toGeoPermissionError(error);
        lastError = mapped;
        // Denied is final. A slow or unavailable attempt is not: a later
        // reading can still land before the deadline.
        if (error.code === error.PERMISSION_DENIED) fail(mapped);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: timeoutMs,
      },
    );

    options.signal?.addEventListener("abort", onAbort, { once: true });
  });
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
      (error) => reject(toGeoPermissionError(error)),
      // maximumAge: 0 — a cached fix can be a stale cell-tower reading.
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 },
    );
  });
}
