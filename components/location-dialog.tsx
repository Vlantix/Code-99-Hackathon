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
  GeoPermissionError,
  currentOrigin,
  getBrowserPosition,
  isEmbeddedFrame,
  type GeoPoint,
} from "@/lib/geo";

type Phase = "intro" | "requesting" | "blocked" | "unavailable";

function LocationDialog({
  initialPoint = null,
  onCancel,
  onLocated,
}: {
  initialPoint?: GeoPoint | null;
  onCancel: () => void;
  onLocated: (point: GeoPoint) => void;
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
  const allowRef = useRef<HTMLButtonElement>(null);
  const watchdog = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    allowRef.current?.focus();
  }, []);

  // A host that never answers the permission prompt (an embedded or desktop
  // preview, for example) leaves getCurrentPosition pending forever, so the
  // dialog must give up on its own.
  useEffect(() => {
    return () => {
      if (watchdog.current) clearTimeout(watchdog.current);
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
    if (watchdog.current) clearTimeout(watchdog.current);
    watchdog.current = setTimeout(() => {
      setFramed(isEmbeddedFrame());
      setDetail(
        "The browser never answered the permission prompt. Enter coordinates, or allow the site and try again.",
      );
      setPhase("unavailable");
    }, 15000);

    try {
      const position = await getBrowserPosition();
      if (watchdog.current) clearTimeout(watchdog.current);
      onLocated(position);
    } catch (error) {
      if (watchdog.current) clearTimeout(watchdog.current);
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
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50">
            {phase === "blocked" || phase === "unavailable" ? (
              <AlertTriangle className="h-4 w-4 text-amber-600" />
            ) : (
              <MapPin className="h-4 w-4 text-blue-600" />
            )}
          </span>
          <div className="min-w-0">
            <h2
              id="location-dialog-title"
              className="text-[13px] font-extrabold tracking-tight text-slate-900"
            >
              {manual
                ? "Enter the coordinates"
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
                  ? "CivicLink reads your device location once to pin this barangay on the map. Your browser will ask you to allow it."
                  : phase === "requesting"
                    ? "Waiting for your browser… Choose “Allow” in the permission prompt."
                    : phase === "blocked"
                      ? framed
                        ? "Your browser permission may already be on — an embedded frame disables location for the page regardless."
                        : "Your browser refused to share a location for this page."
                      : "Your browser could not work out a position."}
            </p>
          </div>
        </div>

        {phase === "requesting" && (
          <p className="mt-3 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-[10px] text-slate-600">
            <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
            If no prompt appears, use Try again after allowing this site in your
            browser settings.
          </p>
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
                  className="mt-2 inline-flex h-7 items-center gap-1.5 rounded-md border border-amber-300 bg-white px-2 text-[9.5px] font-semibold text-amber-900 hover:bg-amber-100"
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
              <p className="mt-2 border-t border-amber-200 pt-1.5 text-[9.5px] leading-4 text-amber-800">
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
                <span className="mb-1 block text-[9.5px] font-semibold text-slate-600">
                  Latitude
                </span>
                <input
                  value={lat}
                  onChange={(event) => setLat(event.target.value)}
                  inputMode="decimal"
                  placeholder="10.7202"
                  className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-[9.5px] font-semibold text-slate-600">
                  Longitude
                </span>
                <input
                  value={lng}
                  onChange={(event) => setLng(event.target.value)}
                  inputMode="decimal"
                  placeholder="122.5621"
                  className="h-8 w-full rounded-lg border border-slate-200 px-2.5 text-[11px] outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                />
              </label>
            </div>
            {manualError && (
              <p role="alert" className="text-[9.5px] font-medium text-red-700">
                {manualError}
              </p>
            )}
            <p className="text-[9.5px] leading-4 text-slate-500">
              Right-click the spot in Google Maps and choose the first line to
              copy its coordinates.
            </p>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {manual ? (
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
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700"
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
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700 disabled:opacity-60"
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
        initial={initialPoint}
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
  const resolver = useRef<((point: GeoPoint | null) => void) | null>(null);
  const [open, setOpen] = useState(false);

  const finish = useCallback((point: GeoPoint | null) => {
    setOpen(false);
    const resolve = resolver.current;
    resolver.current = null;
    resolve?.(point);
  }, []);

  const requestLocation = useCallback(() => {
    return new Promise<GeoPoint | null>((resolve) => {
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
