"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Layers,
  MapPin,
  Search,
  X,
} from "lucide-react";
import { MarkerClusterer, SuperClusterAlgorithm } from "@googlemaps/markerclusterer";
import type { MapIncident } from "@/lib/map-points";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
} from "@/lib/report-labels";
import { RelativeTime } from "@/components/relative-time";
import { ticketRef } from "@/lib/format";

type Status = MapIncident["status"];
type Priority = MapIncident["priority"];

const PRIORITY_COLOR: Record<Priority, string> = {
  critical: "#EF4444",
  high: "#F59E0B",
  normal: "#2563eb",
  low: "#64748B",
};

function urgencyColor(incident: MapIncident): string {
  if (incident.status === "resolved" || incident.status === "closed") return "#3b82f6";
  return PRIORITY_COLOR[incident.priority] ?? "#2563eb";
}

const MAP_ID = process.env.NEXT_PUBLIC_GOOGLE_MAPS_MAP_ID || "57efaf707fb70728560c85a3";

const URGENCY_THEME = {
  critical: { color: "#EF4444", glow: "rgba(239, 68, 68, 0.55)" },
  high: { color: "#F59E0B", glow: "rgba(245, 158, 11, 0.50)" },
  routine: { color: "#2563eb", glow: "rgba(37, 99, 235, 0.45)" },
  resolved: { color: "#3b82f6", glow: "rgba(16, 185, 129, 0.45)" },
};

const CATEGORY_ICONS: Record<string, string> = {
  power: `<path d="M19 9l-5 7h4l-1 6 5-7h-4l1-6z" fill="#FFFFFF"/>`,
  tree: `<path d="M18 8l-4.5 6h2.8L13 18h4v3h2v-3h4l-3.3-4h2.8L18 8z" fill="#FFFFFF"/>`,
  water: `<path d="M18 8.5s-4.5 4.9-4.5 8a4.5 4.5 0 009 0c0-3.1-4.5-8-4.5-8z" fill="#FFFFFF"/>`,
  hazard: `<path d="M18 9l-6 10.5h12L18 9zm-.8 4h1.6v3.2h-1.6V13zm0 4.2h1.6v1.4h-1.6v-1.4z" fill="#FFFFFF"/>`,
  noise: `<path d="M14 14v4h2.5l3.5 3V11l-3.5 3H14zm8.5 2a3.5 3.5 0 00-1.8-3v6a3.5 3.5 0 001.8-3z" fill="#FFFFFF"/>`,
};

const MEDIA_BADGE_ICONS: Record<string, string> = {
  video: `<svg width="8" height="8" viewBox="0 0 10 10"><path d="M3 2l5.5 3L3 8V2z" fill="#FFF"/></svg>`,
  photo: `<svg width="9" height="9" viewBox="0 0 12 12"><rect x="1.5" y="3" width="9" height="6.5" rx="1.2" fill="none" stroke="#FFF" stroke-width="1.3"/><circle cx="6" cy="6.2" r="1.5" fill="#FFF"/></svg>`,
  audio: `<svg width="9" height="9" viewBox="0 0 12 12"><path d="M2.5 5v2M5 3.2v5.6M7.5 2v8M10 4.5v3" stroke="#FFF" stroke-width="1.4" stroke-linecap="round"/></svg>`,
};

function buildPinContent(
  report: any,
  { isSelected, ripplesOn }: { isSelected: boolean; ripplesOn: boolean },
) {
  const urgency = (report.urgency || "routine").toLowerCase() as keyof typeof URGENCY_THEME;
  const theme = URGENCY_THEME[urgency] || URGENCY_THEME.routine;

  const text = `${report.category || ""} ${report.title || ""}`.toLowerCase();
  let iconKey = "hazard";
  if (text.includes("poste") || text.includes("kuryente") || text.includes("wire") || text.includes("light")) iconKey = "power";
  else if (text.includes("kahoy") || text.includes("tree") || text.includes("branch")) iconKey = "tree";
  else if (text.includes("tubig") || text.includes("baha") || text.includes("drain") || text.includes("gripo") || text.includes("flood")) iconKey = "water";
  else if (text.includes("noise") || text.includes("gamo") || text.includes("karaoke")) iconKey = "noise";

  const mediaType = report.hasVideo ? "video" : report.hasAudio ? "audio" : report.hasPhoto ? "photo" : null;
  const showRipples = ripplesOn && (urgency === "critical" || urgency === "high");

  const el = document.createElement("div");
  el.className = `esumbong-marker-root ${isSelected ? "is-selected" : ""}`;
  el.style.setProperty("--pin-color", theme.color);
  el.style.setProperty("--pin-glow", theme.glow);

  el.innerHTML = `
    ${isSelected ? `
      <div class="esumbong-selected-pill">
        <span style="width:7px;height:7px;border-radius:50%;background:${theme.color};display:inline-block;"></span>
        <span>${report.barangay || "Iloilo City"} · ${report.ticketCode || report.id}</span>
      </div>
    ` : ""}

    <div class="esumbong-ground-glow"></div>

    ${showRipples ? `
      <span class="esumbong-ground-ripple"></span>
      ${urgency === "critical" ? `<span class="esumbong-ground-ripple wave-2"></span>` : ""}
    ` : ""}

    <svg class="esumbong-teardrop-svg" width="36" height="44" viewBox="0 0 36 44">
      <path
        d="M18 1.5C9.44 1.5 2.5 8.44 2.5 17c0 11.4 15.5 25 15.5 25s15.5-13.6 15.5-25C33.5 8.44 26.56 1.5 18 1.5z"
        fill="${theme.color}"
        stroke="#FFFFFF"
        stroke-width="2.5"
        stroke-linejoin="round"
      />
      ${CATEGORY_ICONS[iconKey]}
    </svg>

    ${mediaType ? `<div class="esumbong-media-chip">${MEDIA_BADGE_ICONS[mediaType]}</div>` : ""}
  `;

  return el;
}

function pinSvg(priority: Priority, status: Status, selected: boolean) {
  const color = urgencyColor({ priority, status } as MapIncident);
  const w = selected ? 42 : 34;
  const h = selected ? 52 : 42;
  const cx = w / 2;
  const cy = h * 0.36;
  const r = selected ? 11 : 9;
  const path = `M${cx},${h} C${cx - 4},${h - 8} ${cx - r - 2},${cy + r + 4} ${cx - r},${cy} A${r},${r} 0 1,1 ${cx + r},${cy} C${cx + r + 2},${cy + r + 4} ${cx + 4},${h - 8} ${cx},${h} Z`;
  const outline = 2.5;
  // white category icon (simple dot + check-ish mark)
  const icon = `<circle cx="${cx}" cy="${cy}" r="3.6" fill="#FFFFFF" />`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <path d="${path}" fill="${color}" stroke="#FFFFFF" stroke-width="${outline}" />
    ${icon}
  </svg>`;
}

let mapsPromise: Promise<typeof google> | null = null;
function loadGoogleMaps(apiKey: string): Promise<typeof google> {
  if (typeof window === "undefined") return Promise.reject(new Error("Google Maps needs a browser."));
  if (window.google?.maps?.marker) return Promise.resolve(window.google);
  if (mapsPromise) return mapsPromise;
  mapsPromise = new Promise<typeof google>((resolve, reject) => {
    const existing = document.getElementById("civic-google-maps");
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps?.marker) resolve(window.google);
        else reject(new Error("Google Maps did not initialise."));
      });
      return;
    }
    const script = document.createElement("script");
    script.id = "civic-google-maps";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly&libraries=marker`;
    script.onload = () => {
      if (window.google?.maps?.marker) resolve(window.google);
      else reject(new Error("Google Maps did not initialise."));
    };
    script.onerror = () => reject(new Error("Could not reach Google Maps."));
    document.head.appendChild(script);
  });
  return mapsPromise;
}

type DetailReport = {
  id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  address: string;
  barangayName: string | null;
  reporterName: string;
  aiAnalysis?: { summary?: string | null; department?: string | null; confidence?: number | null };
  images: { path: string; url: string | null }[];
};

const URGENCY_FILTERS = [
  { key: "all", label: "All", color: "#94A3B8" },
  { key: "critical", label: "Critical", color: "#EF4444" },
  { key: "high", label: "High", color: "#F59E0B" },
  { key: "normal", label: "Routine", color: "#2563eb" },
  { key: "resolved", label: "Resolved", color: "#3b82f6" },
];

export function IncidentMap({ incidents, apiKey }: { incidents: MapIncident[]; apiKey: string | null }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [urgency, setUrgency] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [gpsFilter, setGpsFilter] = useState<"all" | "exact" | "centre">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [rippleOn, setRippleOn] = useState(true);
  const [inViewIds, setInViewIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<DetailReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [mediaTab, setMediaTab] = useState<"photo" | "video" | "audio">("photo");
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, Status>>({});

  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const clustererRef = useRef<MarkerClusterer | null>(null);
  const markersMapRef = useRef<Map<string, google.maps.marker.AdvancedMarkerElement>>(new Map());
  const advancedLibRef = useRef<typeof google | null>(null);

  const incidentsWithStatus = useMemo(
    () => incidents.map((i) => ({ ...i, status: statusOverrides[i.id] ?? i.status })),
    [incidents, statusOverrides],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return incidentsWithStatus.filter((incident) => {
      if (urgency !== "all") {
        if (urgency === "resolved") {
          if (incident.status !== "resolved" && incident.status !== "closed") return false;
        } else if (incident.priority !== urgency) return false;
      }
      if (category !== "all" && incident.category !== category) return false;
      if (gpsFilter === "exact" && !incident.located) return false;
      if (gpsFilter === "centre" && incident.located) return false;
      if (term.length > 0) {
        const hay = `${incident.title} ${incident.address} ${incident.barangayName ?? ""} ${incident.id}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [incidentsWithStatus, urgency, category, gpsFilter, query]);

  const categories = useMemo(
    () => Array.from(new Set(incidents.map((i) => i.category))),
    [incidents],
  );

  const selected = filtered.find((i) => i.id === selectedId) ?? incidentsWithStatus.find((i) => i.id === selectedId) ?? null;

  // Pre-select top Critical ticket on mount
  useEffect(() => {
    if (selectedId !== null) return;
    const target =
      incidents.find((i) => ticketRef(i.id) === "SBG-50DBCEC4") ??
      incidents.find((i) => i.priority === "critical") ??
      incidents[0];
    if (target) {
      const t = window.setTimeout(() => setSelectedId(target.id), 0);
      return () => window.clearTimeout(t);
    }
  }, [incidents, selectedId]);

  // Load detail when selected
  useEffect(() => {
    if (!selectedId) {
      const t = window.setTimeout(() => setDetail(null), 0);
      return () => window.clearTimeout(t);
    }
    let cancelled = false;
    const t = window.setTimeout(() => setDetailLoading(true), 0);
    fetch(`/api/reports/${selectedId}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (!cancelled && d?.report) setDetail(d.report); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setDetailLoading(false); });
    return () => { cancelled = true; window.clearTimeout(t); };
  }, [selectedId]);

  // Init map
  useEffect(() => {
    if (!apiKey || !canvasRef.current || mapRef.current) return;
    let cancelled = false;
    const host = window as unknown as { gm_authFailure?: () => void };
    host.gm_authFailure = () => {
      if (cancelled) return;
      setReady(false);
      setError("Google Maps rejected the configured key.");
    };

    loadGoogleMaps(apiKey)
      .then((g) => {
        if (cancelled || !canvasRef.current) return;
        advancedLibRef.current = g;
        const map = new g.maps.Map(canvasRef.current, {
          center: { lat: 10.7015, lng: 122.564 },
          zoom: 15,
          mapId: MAP_ID,
          disableDefaultUI: true,
          clickableIcons: false,
        });
        mapRef.current = map;

        map.addListener("idle", () => {
          const bounds = map.getBounds();
          if (!bounds) return;
          const ids = incidentsWithStatus
            .filter((inc) => bounds.contains({ lat: inc.latitude, lng: inc.longitude }))
            .map((inc) => inc.id);
          setInViewIds(ids);
        });

        const clusterer = new MarkerClusterer({
          map,
          markers: [],
          algorithm: new SuperClusterAlgorithm({ radius: 95, maxZoom: 15 }),
          renderer: {
            render(cluster, _stats, m) {
              const count = cluster.count;
              const position = cluster.position;
              const el = document.createElement("div");
              el.className = "es-cluster";
              el.innerHTML = `
                <div class="es-cluster-capsule">
                  <span class="es-cluster-dot"></span>
                  <span>${count} cases</span>
                </div>`;
              const AdvancedMarker = (g as { maps: { marker: { AdvancedMarkerElement: new (opts: unknown) => google.maps.marker.AdvancedMarkerElement } } }).maps.marker.AdvancedMarkerElement;
              const am = new AdvancedMarker({
                position,
                content: el,
                map: m,
                zIndex: 1000 + count,
              });
              am.addListener("click", () => {
                const targetZoom = Math.min((m.getZoom() ?? 13) + 2, 18);
                const startZoom = m.getZoom() ?? 13;
                const startCenter = m.getCenter();
                if (!startCenter) {
                  m.setZoom(targetZoom);
                  m.panTo(position);
                  return;
                }
                const startLat = startCenter.lat();
                const startLng = startCenter.lng();
                const p = position as unknown as { lat: () => number; lng: () => number };
                const targetLat: number = p.lat();
                const targetLng: number = p.lng();
                const duration = 480;
                const startTime = performance.now();
                const tick = (now: number) => {
                  const t = Math.min((now - startTime) / duration, 1);
                  // ease-in-out cubic
                  const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
                  const z = startZoom + (targetZoom - startZoom) * e;
                  m.setCenter({
                    lat: startLat + (targetLat - startLat) * e,
                    lng: startLng + (targetLng - startLng) * e,
                  });
                  // zoom changes in whole steps to avoid tile flicker, but timed
                  m.setZoom(Math.round(z));
                  if (t < 1) requestAnimationFrame(tick);
                };
                requestAnimationFrame(tick);
              });
              return am;
            },
          },
        });
        clustererRef.current = clusterer;

        setReady(true);
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        setError(
          loadError instanceof Error && /reach/i.test(loadError.message)
            ? "Google Maps could not be reached."
            : "Google Maps could not start with this key.",
        );
      });

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey]);

  // Apply theme change (no styles array; dark treatment via overlay)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.setOptions({});
  }, [theme]);

  // Sync markers with filtered list
  useEffect(() => {
    const map = mapRef.current;
    const clusterer = clustererRef.current;
    const g = advancedLibRef.current;
    if (!ready || !map || !clusterer || !g) return;

    markersMapRef.current.forEach((m) => { m.map = null; });
    markersMapRef.current.clear();
    clusterer.clearMarkers();

    const newMarkers: google.maps.marker.AdvancedMarkerElement[] = [];
    for (const incident of filtered) {
      const selected = incident.id === selectedId;
      const urgency =
        incident.status === "resolved" || incident.status === "closed"
          ? "resolved"
          : incident.priority === "critical"
            ? "critical"
            : incident.priority === "high"
              ? "high"
              : "routine";
      const report = {
        urgency,
        category: incident.category,
        title: incident.title,
        barangay: incident.barangayName,
        ticketCode: ticketRef(incident.id),
        id: incident.id,
        hasPhoto: false,
        hasVideo: false,
        hasAudio: false,
      };
      const el = buildPinContent(report, { isSelected: selected, ripplesOn: rippleOn });

      const am = new g.maps.marker.AdvancedMarkerElement({
        position: { lat: incident.latitude, lng: incident.longitude },
        content: el,
        zIndex: selected ? 1000 : 10,
      });
      am.addListener("click", () => setSelectedId(incident.id));
      el.addEventListener("mouseenter", () => setHoveredId(incident.id));
      el.addEventListener("mouseleave", () => setHoveredId(null));
      markersMapRef.current.set(incident.id, am);
      newMarkers.push(am);
    }
    clusterer.addMarkers(newMarkers);
  }, [filtered, selectedId, ready, rippleOn, incidentsWithStatus]);

  // pan to selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    map.panTo({ lat: selected.latitude, lng: selected.longitude });
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleResolve = async () => {
    if (!selectedId) return;
    try {
      const res = await fetch(`/api/reports/${selectedId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved", note: "Resolved via map triage." }),
      });
      if (res.ok) {
        setStatusOverrides((prev) => ({ ...prev, [selectedId]: "resolved" }));
      }
    } catch {}
  };

  const inViewIncidents = useMemo(
    () => filtered.filter((i) => inViewIds.includes(i.id)),
    [filtered, inViewIds],
  );

  if (!apiKey) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-slate-100 p-4">
        <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-sm">
          <MapPin className="mx-auto h-6 w-6 text-slate-400" />
          <p className="mt-2 text-sm font-semibold text-slate-800">Map unavailable</p>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            The incident map is temporarily unavailable. You can still review cases from Reports.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <div ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {theme === "dark" && (
        <div className="pointer-events-none absolute inset-0 z-[1]" style={{ background: "rgba(15, 23, 42, 0.25)" }} />
      )}
      {!ready && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-100/60 text-sm font-medium text-slate-600">
          Loading map...
        </div>
      )}
      {error && (
        <div role="status" className="absolute inset-0 z-[20] flex items-center justify-center bg-slate-100/90 p-4">
          <div className="max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-center shadow-lg">
            <MapPin className="mx-auto h-6 w-6 text-slate-400" />
            <p className="mt-2 text-sm font-semibold text-slate-800">Map could not load</p>
            <p className="mt-1 text-xs leading-5 text-slate-500">The incident map is temporarily unavailable. You can still review cases from Reports.</p>
          </div>
        </div>
      )}

      {/* Top-left glass filter bar */}
      <div className={`absolute left-4 top-4 z-10 flex flex-wrap items-center gap-2 rounded-full border border-white/60 bg-white/95 px-3 py-2 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md ${error ? "hidden" : ""}`}>
        <div className="flex items-center gap-1">
          {URGENCY_FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setUrgency(f.key)}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                urgency === f.key ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: f.color }} />
              {f.label}
            </button>
          ))}
        </div>
        <div className="h-5 w-px bg-slate-200" />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-full border-0 bg-transparent text-[11px] font-medium text-slate-600 outline-none"
        >
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>
        <div className="h-5 w-px bg-slate-200" />
        <select
          value={gpsFilter}
          onChange={(e) => setGpsFilter(e.target.value as "all" | "exact" | "centre")}
          className="rounded-full border-0 bg-transparent text-[11px] font-medium text-slate-600 outline-none"
        >
          <option value="all">All precision</option>
          <option value="exact">Exact GPS</option>
          <option value="centre">Barangay Centre</option>
        </select>
        <div className="h-5 w-px bg-slate-200" />
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ticket or location…"
            className="h-7 w-44 rounded-full border border-slate-200 bg-slate-50 pl-7 pr-2 text-[11px] outline-none focus:border-blue-400 focus:bg-white"
          />
        </div>
      </div>

      {/* Right in-view rail */}
      <div className={`absolute right-4 top-4 z-10 w-72 max-h-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md ${error ? "hidden" : ""}`}>
        <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
          <p className="text-[12px] font-semibold text-slate-900">In view</p>
          <span className="text-[10px] font-medium text-slate-500">{inViewIncidents.length}</span>
        </div>
        <div className="max-h-[60vh] divide-y divide-slate-100 overflow-y-auto">
          {inViewIncidents.map((incident) => (
            <button
              key={incident.id}
              onClick={() => setSelectedId(incident.id)}
              onMouseEnter={() => setHoveredId(incident.id)}
              onMouseLeave={() => setHoveredId(null)}
              className={`flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition ${
                incident.id === selectedId ? "bg-slate-50" : "hover:bg-slate-50/70"
              } ${hoveredId === incident.id ? "bg-blue-50/60" : ""}`}
            >
              <span
                className="mt-0.5 inline-flex h-3 w-3 shrink-0 rounded-full"
                style={{ backgroundColor: urgencyColor(incident) }}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[11.5px] font-medium text-slate-800">{incident.title}</span>
                <span className="mt-0.5 block truncate text-[10px] text-slate-500">{incident.address}</span>
              </span>
              <span className="shrink-0 text-[9px] text-slate-400">{ticketRef(incident.id).slice(4)}</span>
            </button>
          ))}
          {inViewIncidents.length === 0 && (
            <p className="px-4 py-6 text-center text-[10.5px] text-slate-500">No incidents in view.</p>
          )}
        </div>
      </div>

      {/* Bottom-left case card */}
      {selected && (
        <div className={`absolute bottom-4 left-4 z-10 w-[360px] max-w-[calc(100%-2rem)] overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_18px_40px_-16px_rgba(15,23,42,0.35)] backdrop-blur-md ${error ? "hidden" : ""}`}>
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-white">
                {ticketRef(selected.id)}
              </span>
              <span
                className="rounded px-1.5 py-0.5 text-[8.5px] font-extrabold uppercase tracking-wide text-white"
                style={{ backgroundColor: urgencyColor(selected) }}
              >
                {PRIORITY_LABELS[selected.priority].toUpperCase()}
              </span>
            </div>
            <button onClick={() => setSelectedId(null)} className="text-slate-400 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="px-4 py-3">
            <p className="text-[13px] font-semibold leading-5 text-slate-900">{selected.title}</p>
            <p className="mt-1 flex items-center gap-1 text-[10.5px] text-slate-500">
              <MapPin className="h-3 w-3" /> {selected.address}
              {selected.barangayName ? ` · ${selected.barangayName}` : ""}
            </p>
            <p className="mt-1 text-[10px] text-slate-400">
              {selected.located ? "Exact GPS" : "Barangay centre"} ·{" "}
              <RelativeTime date={selected.createdAt} className="text-[10px] text-slate-400" />
            </p>

            {detailLoading && <p className="mt-2 text-[10.5px] text-slate-500">Loading case…</p>}

            {detail && (
              <>
                <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">AI assessment</p>
                  <p className="mt-0.5 text-[10.5px] text-slate-700">
                    {detail.aiAnalysis?.summary ?? "No AI summary available."}
                  </p>
                  {detail.aiAnalysis?.department && (
                    <p className="mt-0.5 text-[9.5px] text-slate-500">Department: {detail.aiAnalysis.department}</p>
                  )}
                </div>
                <p className="mt-2 text-[10px] text-slate-500">
                  Reporter: <span className="font-semibold text-slate-700">{detail.reporterName}</span>
                </p>

                {/* media tabs */}
                <div className="mt-3">
                  <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5">
                    {(["photo", "video", "audio"] as const).map((t) => (
                      <button
                        key={t}
                        onClick={() => setMediaTab(t)}
                        className={`flex-1 rounded-md px-2 py-1 text-[10px] font-semibold capitalize transition ${
                          mediaTab === t ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                  <div className="mt-2">
                    {mediaTab === "photo" && (
                      detail.images?.length ? (
                        <div className="grid grid-cols-3 gap-1.5">
                          {detail.images.map((img, i) =>
                            img.url ? (
                              <button
                                key={i}
                                onClick={() => setLightbox(img.url!)}
                                className="overflow-hidden rounded-lg border border-slate-200"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={img.url} alt="evidence" className="h-16 w-full object-cover" />
                              </button>
                            ) : null,
                          )}
                        </div>
                      ) : (
                        <p className="py-3 text-center text-[10px] text-slate-400">No photo evidence.</p>
                      )
                    )}
                    {mediaTab === "video" && (
                      <p className="py-3 text-center text-[10px] text-slate-400">No video evidence.</p>
                    )}
                    {mediaTab === "audio" && (
                      <p className="py-3 text-center text-[10px] text-slate-400">No audio evidence.</p>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="mt-3 flex gap-2">
              <button
                onClick={handleResolve}
                className="flex-1 rounded-lg bg-blue-600 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-blue-700"
              >
                Mark resolved
              </button>
              <Link
                href={`/reports/${selected.id}`}
                className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-center text-[11px] font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Open case
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Bottom-right HUD: theme toggle + ripple toggle + legend */}
      <div className={`absolute bottom-4 right-4 z-10 flex flex-col items-end gap-2 ${error ? "hidden" : ""}`}>
        <div className="flex items-center gap-2 rounded-full border border-white/60 bg-white/95 px-3 py-2 shadow backdrop-blur-md">
          <button
            onClick={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
            className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700"
          >
            <Layers className="h-3.5 w-3.5" />
            {theme === "light" ? "Cool Slate" : "Soft Dusk"}
          </button>
          <div className="h-4 w-px bg-slate-200" />
          <button
            onClick={() => setRippleOn((v) => !v)}
            className={`text-[10px] font-medium ${rippleOn ? "text-blue-600" : "text-slate-400"}`}
          >
            Ripples {rippleOn ? "on" : "off"}
          </button>
        </div>
        <div className="rounded-full border border-white/60 bg-white/95 px-3 py-1.5 text-[9.5px] text-slate-500 shadow backdrop-blur-md">
          <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: "#EF4444" }} />Critical
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#F59E0B" }} />High
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#2563eb" }} />Routine
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#3b82f6" }} />Resolved
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-black/70"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={lightbox} alt="evidence" className="max-h-[80%] max-w-[80%] rounded-xl" />
        </div>
      )}
    </div>
  );
}
