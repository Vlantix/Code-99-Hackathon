"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  PencilLine,
} from "lucide-react";
import { MapPicker } from "@/components/map-picker";
import {
  APPROXIMATE_ACCURACY_METERS,
  GeoPermissionError,
  HIGH_ACCURACY_TIMEOUT_MS,
  PRECISE_ACCURACY_METERS,
  currentOrigin,
  formatAccuracy,
  getGeoReadiness,
  getHighAccuracyPosition,
  isEmbeddedFrame,
  type GeoFix,
  type GeoPoint,
  type LocatedPoint,
} from "@/lib/geo";

type Phase = "intro" | "requesting" | "coarse" | "blocked" | "unavailable";

type Reading = { accuracy: number; bestAccuracy: number; samples: number };

function LocationDialog({
  initialPoint = null,
  onCancel,
  onLocated,
}: {
  initialPoint?: GeoPoint | null;
  onCancel: () => void;
  onLocated: (point: LocatedPoint) => void;
}) {
  // The dialog is mounted only while it is open, so a fresh mount is the
  // initial state and no reset effect is needed.
  const [framed, setFramed] = useState(() => isEmbeddedFrame());
  const [phase, setPhase] = useState<Phase>("intro");
  const [detail, setDetail] = useState<string | null>(null);
  const [host] = useState(() => currentOrigin());
  const [manual, setManual] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [manualError, setManualError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [reading, setReading] = useState<Reading | null>(null);
  const allowRef = useRef<HTMLButtonElement>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inFlight = useRef<AbortController | null>(null);

  useEffect(() => {
    allowRef.current?.focus();
  }, []);

  // Knowing the permission up front turns a dead-end prompt into an
  // explanation, and an insecure origin has no prompt at all. Both checks are
  // read-only: neither triggers a permission request.
  useEffect(() => {
    let active = true;
    void getGeoReadiness().then((state) => {
      if (!active) return;
      if (!state.supported) {
        setDetail(
          "This browser cannot share a device location. Place the pin on the map or enter coordinates instead.",
        );
        setPhase("blocked");
        return;
      }
      if (!state.secureContext) {
        setDetail(
          "Location needs HTTPS (or localhost). Open the app over a secure address, or place the pin by hand.",
        );
        setPhase("blocked");
        return;
      }
      if (state.permission === "denied") {
        setDetail(
          "This site's location permission is already blocked in your browser settings.",
        );
        setPhase("blocked");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // A host that never answers the permission prompt (an embedded or desktop
  // preview, for example) leaves the watch silent, so the dialog gives up a
  // little after the watcher's own window and offers the manual routes.
  useEffect(() => {
    return () => {
      if (watchdog.current) clearTimeout(watchdog.current);
      inFlight.current?.abort();
    };
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const ask = async () => {
    setPhase("requesting");
    setDetail(null);
    setReading(null);
    setFix(null);

    inFlight.current?.abort();
    const controller = new AbortController();
    inFlight.current = controller;

    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = setTimeout(() => {
      controller.abort();
      setFramed(isEmbeddedFrame());
      setDetail(
        "The browser never answered the permission prompt. Place the pin on the map, enter coordinates, or allow the site and try again.",
      );
      setPhase("unavailable");
    }, HIGH_ACCURACY_TIMEOUT_MS + 5000);

    try {
      const result = await getHighAccuracyPosition({
        signal: controller.signal,
        onProgress: (value) => setReading(value),
      });
      if (watchdog.current) clearTimeout(watchdog.current);

      // A coarse reading almost always means "Precise Location" is off for the
      // browser, or the device has no GPS. Keep the dialog open so the resident
      // can fix the setting or place the pin themselves instead of silently
      // filing a report pinned hundreds of metres off.
      if (result.isApproximate) {
        setFix(result);
        setPhase("coarse");
        return;
      }

      onLocated({
        latitude: result.latitude,
        longitude: result.longitude,
        accuracy: result.accuracy,
      });
    } catch (error) {
      if (watchdog.current) clearTimeout(watchdog.current);
      if (controller.signal.aborted) return;

      const reason =
        error instanceof GeoPermissionError ? error.reason : "unavailable";
      setDetail(error instanceof Error ? error.message : null);
      setFramed(isEmbeddedFrame());
      setPhase(
        reason === "denied" || reason === "preview" || reason === "insecure"
          ? "blocked"
          : "unavailable",
      );
    }
  };

  const useReading = () => {
    if (!fix) return;
    onLocated({
      latitude: fix.latitude,
      longitude: fix.longitude,
      accuracy: fix.accuracy,
    });
  };

  const copyAddress = async () => {
    try {
      await navigator.clipboard.writeText(`${host}/government/staff`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const useManual = () => {
    const latitude = Number(lat.trim());
    const longitude = Number(lng.trim());
    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      setManualError("Enter valid latitude and longitude, for example 10.7202, 122.5621.");
      return;
    }
    setManualError(null);
    onLocated({ latitude, longitude });
  };

  return (
    <>
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-dialog-title"
        className="w-full max-w-[380px] rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
      >
        <div className="flex items-start gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-50">
            {phase === "blocked" ||
            phase === "unavailable" ||
            phase === "coarse" ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <MapPin className="h-4 w-4 text-teal-600" />
            )}
          </span>
          <div className="min-w-0">
            <h2
              id="location-dialog-title"
              className="text-[13px] font-extrabold tracking-tight text-slate-900"
            >
              {manual
                ? "Enter the coordinates"
                : phase === "coarse"
                  ? "Location is imprecise"
                  : phase === "blocked"
                    ? framed
                      ? "Location is off in this window"
                      : "Location is blocked"
                    : phase === "unavailable"
                      ? "Could not get a location"
                      : "Allow location access"}
            </h2>
            <p className="mt-1 text-[10.5px] leading-4 text-slate-600">
              {manual
                ? "Paste the latitude and longitude of the barangay. The map pin uses them directly."
                : phase === "intro"
                  ? "eSumbong reads your device location once to pin this barangay on the map. Your browser will ask you to allow it."
                                      : phase === "requesting"
                    ? "Waiting for your browser… Choose “Allow” in the permission prompt."
                    : phase === "coarse"
                      ? "The device answered, but only with an approximate area."
                    : phase === "blocked"
                      ? framed
                        ? "Your browser permission may already be on — an embedded frame disables location for the page regardless."
                        : "Your browser refused to share a location for this page."
                      : "Your browser could not work out a position."}
            </p>
          </div>
        </div>

        {phase === "requesting" && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] leading-4 text-slate-600">
            <Loader2 className="mt-0.5 h-3 w-3 shrink-0 animate-spin text-teal-600" />
            <span>
              {reading
                ? `Locking on… ${formatAccuracy(reading.bestAccuracy)} so far, aiming for ${PRECISE_ACCURACY_METERS} m. Keep the page open while the GPS warms up.`
                : "If no prompt appears, use Try again after allowing this site in your browser settings."}
            </span>
          </p>
        )}

        {phase === "coarse" && fix && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2">
            <p className="text-[10px] leading-4 text-amber-900">
              The most precise position this device would give is{" "}
              <span className="font-semibold">{formatAccuracy(fix.accuracy)}</span>{" "}
              — too coarse to pin a street. On iOS and Android this usually means{" "}
              <span className="font-semibold">Precise Location</span> is switched
              off for the browser; a laptop without GPS reports the same thing.
            </p>
            <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-[10.5px] leading-4 text-amber-900">
              <li>
                iOS: Settings → Privacy &amp; Security → Location Services → your
                browser, then turn on Precise Location.
              </li>
              <li>
                Android: long-press the app icon → App info → Permissions →
                Location → Use precise location.
              </li>
            </ol>
            <p className="mt-1.5 text-[10.5px] leading-4 text-amber-800">
              Better than {APPROXIMATE_ACCURACY_METERS} m can also mean you are
              indoors — step outside and try again. Otherwise place the pin
              yourself.
            </p>
          </div>
        )}

        {phase === "blocked" && !manual && (
          <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-2">
            {framed ? (
              <>
                <p className="text-[10px] leading-4 text-amber-900">
                  This page is running inside an embedded frame, which browsers
                  block from location. Open{" "}
                  <span className="font-mono font-semibold">{host}</span> in a
                  normal browser tab to use your device location.
                </p>
                <button
                  type="button"
                  onClick={() => void copyAddress()}
                  className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2 text-[10.5px] font-semibold text-amber-900 hover:bg-amber-100"
                >
                  {copied ? (
                    <Check className="h-3 w-3" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copied ? "Address copied" : "Copy page address"}
                </button>
              </>
            ) : (
              <ol className="list-decimal space-y-1 pl-4 text-[10px] leading-4 text-amber-900">
                <li>
                  Click the site-information icon left of the address bar, then
                  set <span className="font-semibold">Location</span> to{" "}
                  <span className="font-semibold">Allow</span>.
                </li>
                <li>
                  Allow{" "}
                  <span className="font-mono font-semibold">{host}</span> — the
                  permission is saved per address, so allowing{" "}
                  <span className="font-mono">localhost:3000</span> does not
                  allow <span className="font-mono">127.0.0.1:3000</span>.
                </li>
                <li>
                  Chrome, Edge or Brave: Settings → Privacy and security →
                  Site settings → Location. Windows also needs Settings →
                  Privacy &amp; security → Location turned on, and Brave needs
                  its own location setting left on under Settings → Shields.
                </li>
                <li>Reload the page, then click Try again.</li>
              </ol>
            )}
            {detail && (
              <p className="mt-2 border-t border-amber-200 pt-1.5 text-[10.5px] leading-4 text-amber-800">
                {detail}
              </p>
            )}
          </div>
        )}

        {phase === "unavailable" && !manual && (
          <p className="mt-3 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] leading-4 text-slate-600">
            {detail ??
              "Check that location services are turned on, then try again."}
          </p>
        )}

        {manual && (
          <div className="mt-3 space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                  Latitude
                </span>
                <input
                  value={lat}
                  onChange={(event) => setLat(event.target.value)}
                  inputMode="decimal"
                  placeholder="10.7202"
                  className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[10.5px] font-semibold text-slate-600">
                  Longitude
                </span>
                <input
                  value={lng}
                  onChange={(event) => setLng(event.target.value)}
                  inputMode="decimal"
                  placeholder="122.5621"
                  className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-teal-400 focus:ring-2 focus:ring-teal-100"
                />
              </label>
            </div>
            {manualError && (
              <p role="alert" className="text-[10.5px] font-medium text-red-700">
                {manualError}
              </p>
            )}
            <p className="text-[10.5px] leading-4 text-slate-500">
              Right-click the spot in Google Maps and choose the first line to
              copy its coordinates.
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {phase === "coarse" ? (
            <>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <MapIcon className="h-3 w-3" />
                Choose on map
              </button>
              <button
                type="button"
                onClick={() => setManual(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[10px] font-semibold text-slate-500 transition hover:text-slate-700"
              >
                <PencilLine className="h-3 w-3" />
                Enter coordinates
              </button>
              <button
                type="button"
                onClick={() => void ask()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <LocateFixed className="h-3 w-3" />
                Try again
              </button>
              <button
                ref={allowRef}
                type="button"
                onClick={useReading}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#168a83] px-3 text-[10.5px] font-bold text-white transition hover:bg-teal-700"
              >
                <Check className="h-3 w-3" />
                Use this location
              </button>
            </>
          ) : manual ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setManual(false);
                  setManualError(null);
                }}
                className="h-8 rounded-lg border border-slate-200 px-3 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={useManual}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#168a83] px-3 text-[10.5px] font-bold text-white transition hover:bg-teal-700"
              >
                <Check className="h-3 w-3" />
                Use coordinates
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMapOpen(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                <MapIcon className="h-3 w-3" />
                Choose on map
              </button>
              <button
                type="button"
                onClick={() => setManual(true)}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-[10px] font-semibold text-slate-500 transition hover:text-slate-700"
              >
                <PencilLine className="h-3 w-3" />
                Enter coordinates instead
              </button>
              <button
                type="button"
                onClick={onCancel}
                className="h-8 rounded-lg border border-slate-200 px-3 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                {phase === "requesting"
                  ? "Cancel"
                  : phase === "blocked" || phase === "unavailable"
                    ? "Close"
                    : "Not now"}
              </button>
              <button
                ref={allowRef}
                type="button"
                onClick={() => void ask()}
                disabled={phase === "requesting"}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#168a83] px-3 text-[10.5px] font-bold text-white transition hover:bg-teal-700 disabled:opacity-60"
              >
                {phase === "requesting" ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <LocateFixed className="h-3 w-3" />
                )}
                {phase === "blocked" || phase === "unavailable"
                  ? "Try again"
                  : "Allow location"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
    {mapOpen && (
      <MapPicker
        initial={fix ?? initialPoint}
        onCancel={() => setMapOpen(false)}
        onConfirm={(point) => {
          setMapOpen(false);
          onLocated(point);
        }}
      />
    )}
    </>
  );
}

/**
 * Opens the permission dialog on demand and resolves with the position, or
 * null when the user closes it. Render the returned `locationDialog` once.
 */
export function useLocationPrompt() {
  const resolver = useRef<((point: LocatedPoint | null) => void) | null>(null);
  const [open, setOpen] = useState(false);

  const finish = useCallback((point: LocatedPoint | null) => {
    setOpen(false);
    const resolve = resolver.current;
    resolver.current = null;
    resolve?.(point);
  }, []);

  const requestLocation = useCallback(() => {
    return new Promise<LocatedPoint | null>((resolve) => {
      resolver.current = resolve;
      setOpen(true);
    });
  }, []);

  const cancel = useCallback(() => finish(null), [finish]);

  const locationDialog = open ? (
    <LocationDialog onCancel={cancel} onLocated={finish} />
  ) : null;

  return { requestLocation, locationDialog };
}
