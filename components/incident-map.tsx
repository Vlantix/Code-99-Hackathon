"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Crosshair,
  MapPin,
  Plus,
  TriangleAlert,
} from "lucide-react";
import type { MapIncident } from "@/lib/map-points";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from "@/lib/report-labels";
import { RelativeTime } from "@/components/relative-time";

const PRIORITY_COLOR: Record<string, string> = {
  critical: "#dc2626",
  high: "#d97706",
  normal: "#2563eb",
  low: "#059669",
};

const PRIORITY_DOT: Record<string, string> = {
  critical: "bg-red-600",
  high: "bg-amber-500",
  normal: "bg-blue-600",
  low: "bg-emerald-600",
};

/** Minimal, label-light basemap that matches the rest of the product. */
const MAP_STYLE: google.maps.MapTypeStyle[] = [
  { elementType: "geometry", stylers: [{ color: "#f5f7fa" }] },
  { elementType: "labels.icon", stylers: [{ visibility: "off" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#94a3b8" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#ffffff" }] },
  {
    featureType: "administrative",
    elementType: "geometry.stroke",
    stylers: [{ color: "#e2e8f0" }],
  },
  { featureType: "landscape.natural", elementType: "geometry", stylers: [{ color: "#f8fafc" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry", stylers: [{ color: "#eef4ea" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#e9edf2" }] },
  { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#fef3c7" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#fde68a" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#dbeafe" }] },
];

let mapsPromise: Promise<typeof google> | null = null;

function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Google Maps needs a browser."));
  }
  if (window.google?.maps) return Promise.resolve(window.google);
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise<typeof google>((resolve, reject) => {
    const existing = document.getElementById("civic-google-maps");
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps) resolve(window.google);
        else reject(new Error("Google Maps did not initialise."));
      });
      return;
    }

    const script = document.createElement("script");
    script.id = "civic-google-maps";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      apiKey,
    )}&v=weekly`;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("Google Maps did not initialise."));
    };
    script.onerror = () => reject(new Error("Could not reach Google Maps."));
    document.head.appendChild(script);
  });

  return mapsPromise;
}

function markerIcon(g: typeof google, incident: MapIncident, active: boolean) {
  return {
    path: g.maps.SymbolPath.CIRCLE,
    scale: active ? 13 : incident.priority === "critical" ? 10 : 8.5,
    fillColor: PRIORITY_COLOR[incident.priority] ?? PRIORITY_COLOR.normal,
    fillOpacity: 1,
    strokeColor: "#ffffff",
    strokeWeight: active ? 3.5 : 2.5,
  };
}

/** Percentage position inside the fallback canvas, from the visible bounds. */
function projectFallback(incidents: MapIncident[]) {
  if (incidents.length === 0) return new Map<string, { left: number; top: number }>();
  const lats = incidents.map((incident) => incident.latitude);
  const lngs = incidents.map((incident) => incident.longitude);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const padLat = Math.max((maxLat - minLat) * 0.25, 0.004);
  const padLng = Math.max((maxLng - minLng) * 0.25, 0.004);

  const positions = new Map<string, { left: number; top: number }>();
  for (const incident of incidents) {
    const left =
      12 + ((incident.longitude - (minLng - padLng)) / (maxLng - minLng + padLng * 2)) * 76;
    const top =
      12 + ((maxLat + padLat - incident.latitude) / (maxLat - minLat + padLat * 2)) * 76;
    positions.set(incident.id, {
      left: Math.min(88, Math.max(12, left)),
      top: Math.min(88, Math.max(12, top)),
    });
  }
  return positions;
}

export function IncidentMap({
  incidents,
  apiKey,
}: {
  incidents: MapIncident[];
  apiKey: string | null;
}) {
  const [category, setCategory] = useState<string>("all");
  const [selectedId, setSelectedId] = useState<string | null>(incidents[0]?.id ?? null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersRef = useRef<google.maps.Marker[]>([]);

  const categories = useMemo(() => {
    const seen = new Set(incidents.map((incident) => incident.category));
    return Array.from(seen);
  }, [incidents]);

  const visible = useMemo(
    () =>
      category === "all"
        ? incidents
        : incidents.filter((incident) => incident.category === category),
    [incidents, category],
  );

  const selected = visible.find((incident) => incident.id === selectedId) ?? null;
  const estimated = incidents.filter((incident) => !incident.located).length;
  const fallbackPositions = useMemo(() => projectFallback(visible), [visible]);

  useEffect(() => {
    if (!apiKey || !canvasRef.current || mapRef.current) return;
    let cancelled = false;

    // Google calls this when it rejects the key (billing off, API not enabled,
    // or a blocked referrer) instead of throwing, so surface it as the page's
    // error instead of leaving a grey rectangle.
    const host = window as unknown as { gm_authFailure?: () => void };
    host.gm_authFailure = () => {
      if (cancelled) return;
      setReady(false);
      setError(
        "Google Maps rejected this API key. Enable Billing and the Maps JavaScript API for the key's project, and allow http://localhost:3000 as an HTTP referrer. Showing the coordinate preview instead.",
      );
    };

    loadGoogleMaps(apiKey)
      .then((g) => {
        if (cancelled || !canvasRef.current) return;
        mapRef.current = new g.maps.Map(canvasRef.current, {
          center: visible[0]
            ? { lat: visible[0].latitude, lng: visible[0].longitude }
            : { lat: 10.6926464, lng: 122.5736774 },
          zoom: 14,
          disableDefaultUI: true,
          zoomControl: false,
          fullscreenControl: false,
          streetViewControl: false,
          mapTypeControl: false,
          clickableIcons: false,
          gestureHandling: "greedy",
          styles: MAP_STYLE,
        });
        setReady(true);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error && /reach/i.test(loadError.message)
              ? "Google Maps could not be reached. Check your connection or the Content-Security-Policy, then reload."
              : "Google Maps could not start with this key. Check that the Maps JavaScript API is enabled and its HTTP referrer allows this page.",
          );
        }
      });

    return () => {
      cancelled = true;
    };
    // The map is created once; markers are drawn by the effect below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  useEffect(() => {
    if (!ready || !mapRef.current || !window.google) return;
    const g = window.google;
    const map = mapRef.current;

    for (const marker of markersRef.current) marker.setMap(null);
    markersRef.current = [];

    if (visible.length === 0) return;

    const bounds = new g.maps.LatLngBounds();
    for (const incident of visible) {
      const marker = new g.maps.Marker({
        map,
        position: { lat: incident.latitude, lng: incident.longitude },
        icon: markerIcon(g, incident, incident.id === selectedId),
        title: incident.title,
        zIndex: incident.id === selectedId ? 999 : incident.priority === "critical" ? 10 : 1,
      });
      marker.addListener("click", () => {
        setSelectedId(incident.id);
        map.panTo({ lat: incident.latitude, lng: incident.longitude });
      });
      markersRef.current.push(marker);
      bounds.extend({ lat: incident.latitude, lng: incident.longitude });
    }

    if (visible.length === 1) {
      map.setCenter(bounds.getCenter());
      map.setZoom(16);
    } else {
      map.fitBounds(bounds, 56);
    }
  }, [visible, selectedId, ready]);

  const focus = (incident: MapIncident) => {
    setSelectedId(incident.id);
    mapRef.current?.panTo({ lat: incident.latitude, lng: incident.longitude });
  };

  return (
    <div className="mx-auto w-full min-w-0 max-w-[1240px] px-4 py-4 sm:px-6 sm:py-5">
      <header className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-blue-700">
            Live situational picture
          </p>
          <h1 className="mt-1 text-[20px] font-extrabold tracking-tight text-slate-900">
            Incident Map
          </h1>
          <p className="mt-0.5 text-[11.5px] leading-4 text-slate-500 sm:leading-normal">
            Every sumbong plotted where it happened, coloured by AI-assessed urgency.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-9 shrink-0 items-center rounded-lg border border-slate-200 bg-white px-2.5 text-[10.5px] font-semibold text-slate-600 sm:h-8">
            {visible.length} of {incidents.length} incidents
          </span>
          <Link
            href="/reports/submit"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white shadow-sm transition hover:bg-blue-700 sm:h-8 sm:flex-none"
          >
            <Plus className="h-3 w-3 shrink-0" />
            Report at location
          </Link>
        </div>
      </header>

      <div className="mt-3 grid min-w-0 gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {/* One scrolling row on phones: wrapping chips stole most of the
              screen before the map even started. */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-slate-200 px-2.5 py-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              type="button"
              onClick={() => setCategory("all")}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[10.5px] font-semibold transition sm:h-7 sm:px-2 ${
                category === "all"
                  ? "bg-slate-900 text-white"
                  : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              All
            </button>
            {categories.map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => setCategory(value)}
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[10.5px] font-semibold transition sm:h-7 sm:px-2 ${
                  category === value
                    ? "bg-slate-900 text-white"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {CATEGORY_LABELS[value]}
              </button>
            ))}
            <span className="ml-auto hidden shrink-0 items-center gap-1 pl-2 pr-1 text-[10px] text-slate-400 sm:inline-flex">
              <Crosshair className="h-3 w-3" />
              Iloilo City
            </span>
          </div>

          <div className="relative min-w-0">
          <div className="relative h-[min(58dvh,420px)] min-h-[300px] w-full overflow-hidden sm:h-[500px] lg:h-[calc(100dvh-260px)]">
            {apiKey && !error ? (
              <>
                <div ref={canvasRef} className="h-full w-full" />
                {!ready && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-50 text-[11.5px] font-medium text-slate-500">
                    Loading Google Maps…
                  </div>
                )}
              </>
            ) : (
              <div className="absolute inset-0 overflow-hidden bg-[#f5f7fa] select-none">
                <div
                  className="absolute inset-0 opacity-60"
                  style={{
                    backgroundImage:
                      "radial-gradient(circle at 1px 1px, #dbe2ea 1px, transparent 0)",
                    backgroundSize: "26px 26px",
                  }}
                />
                <svg
                  className="absolute inset-0 h-full w-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  <path
                    d="M-5,70 C20,62 32,80 55,72 C72,66 85,78 105,70"
                    fill="none"
                    stroke="#cfe3f7"
                    strokeWidth="5"
                  />
                  <path d="M0,38 L100,30" fill="none" stroke="#ffffff" strokeWidth="3" />
                  <path d="M44,0 L50,100" fill="none" stroke="#ffffff" strokeWidth="2.5" />
                  <path d="M0,58 L100,52" fill="none" stroke="#fef3c7" strokeWidth="2" />
                </svg>

                {visible.map((incident) => {
                  const position = fallbackPositions.get(incident.id);
                  if (!position) return null;
                  const active = incident.id === selectedId;
                  return (
                    <button
                      key={incident.id}
                      type="button"
                      onClick={() => setSelectedId(incident.id)}
                      style={{ left: `${position.left}%`, top: `${position.top}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2"
                      title={incident.title}
                    >
                      {incident.priority === "critical" && (
                        <span className="absolute -left-2 -top-2 h-6 w-6 animate-ping rounded-full bg-red-400/40" />
                      )}
                      <span
                        className={`relative flex items-center justify-center rounded-full border-2 border-white shadow-sm transition ${
                          active ? "h-5 w-5" : "h-3.5 w-3.5"
                        }`}
                        style={{
                          backgroundColor:
                            PRIORITY_COLOR[incident.priority] ?? PRIORITY_COLOR.normal,
                        }}
                      />
                    </button>
                  );
                })}

                {visible.length === 0 && (
                  <p className="absolute inset-0 flex items-center justify-center text-[11.5px] text-slate-500">
                    No incidents match this filter.
                  </p>
                )}
              </div>
            )}
          </div>

          {selected && (
              <div className="border-t border-slate-200 bg-white p-3 sm:pointer-events-auto sm:absolute sm:bottom-3 sm:left-3 sm:right-3 sm:z-10 sm:max-w-sm sm:rounded-xl sm:border sm:bg-white/95 sm:shadow-lg sm:backdrop-blur">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      PRIORITY_DOT[selected.priority] ?? PRIORITY_DOT.normal
                    }`}
                  />
                  <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-slate-500">
                    {PRIORITY_LABELS[selected.priority]} · {STATUS_LABELS[selected.status]}
                  </span>
                  <span className="ml-auto text-[9.5px] text-slate-400">
                    {selected.located ? "GPS fix" : "Barangay centre"}
                  </span>
                </div>
                <p className="mt-1 line-clamp-1 text-[12.5px] font-bold text-slate-900">
                  {selected.title}
                </p>
                <p className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-500">
                  <MapPin className="h-3 w-3 shrink-0 text-slate-400" />
                  <span className="line-clamp-1">
                    {selected.address}
                    {selected.barangayName ? ` · ${selected.barangayName}` : ""}
                  </span>
                </p>
                <div className="mt-2 flex items-center justify-between gap-2">
                  <RelativeTime
                    date={selected.createdAt}
                    className="text-[10px] text-slate-400"
                  />
                  <Link
                    href={`/reports/${selected.id}`}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-md border border-slate-200 px-2.5 text-[10px] font-bold text-slate-700 transition hover:bg-slate-50 sm:h-7 sm:px-2"
                  >
                    Open case
                    <ArrowUpRight className="h-3 w-3" />
                  </Link>
                </div>
              </div>
          )}
          </div>

          {(error || !apiKey) && (
            <div className="flex items-start gap-2 border-t border-slate-200 bg-slate-50/70 px-3 py-2 text-[10.5px] leading-4 text-slate-500">
              <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
              {error ??
                "Coordinate preview — set GOOGLE_MAPS_API_KEY in this environment (Vercel → Settings → Environment Variables) and restrict it to your site's domain in Google Cloud to load the live Google basemap."}
            </div>
          )}
        </section>

        <aside className="min-w-0 space-y-3">
          <div className="rounded-xl border border-slate-200 bg-white p-3.5">
            <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">
              Urgency legend
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(["critical", "high", "normal", "low"] as const).map((priority) => (
                <span key={priority} className="flex items-center gap-1.5 text-[10.5px] text-slate-600">
                  <span className={`h-2 w-2 rounded-full ${PRIORITY_DOT[priority]}`} />
                  {PRIORITY_LABELS[priority]}
                </span>
              ))}
            </div>
            <p className="mt-2.5 border-t border-slate-100 pt-2 text-[10px] leading-4 text-slate-400">
              {estimated > 0
                ? `${estimated} of ${incidents.length} pins sit at their barangay centre because no GPS was captured.`
                : "All pins come from a captured GPS fix."}
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2.5">
              <p className="text-[11.5px] font-bold text-slate-900">Incidents in view</p>
              <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                {visible.length}
              </span>
            </div>
            <div className="max-h-[340px] divide-y divide-slate-100 overflow-y-auto sm:max-h-[420px]">
              {visible.map((incident) => (
                <button
                  key={incident.id}
                  type="button"
                  onClick={() => focus(incident)}
                  className={`flex w-full items-start gap-2 px-3.5 py-2.5 text-left transition hover:bg-slate-50 ${
                    incident.id === selectedId ? "bg-blue-50/60" : ""
                  }`}
                >
                  <span
                    className={`mt-1 h-1.5 w-1.5 shrink-0 rounded-full ${
                      PRIORITY_DOT[incident.priority] ?? PRIORITY_DOT.normal
                    }`}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[11.5px] font-semibold text-slate-800">
                      {incident.title}
                    </span>
                    <span className="mt-0.5 block truncate text-[10px] text-slate-500">
                      {incident.address}
                    </span>
                  </span>
                  <RelativeTime
                    date={incident.createdAt}
                    className="shrink-0 text-[9.5px] text-slate-400"
                  />
                </button>
              ))}
              {visible.length === 0 && (
                <p className="px-3.5 py-6 text-center text-[10.5px] text-slate-500">
                  No incidents match this filter.
                </p>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
