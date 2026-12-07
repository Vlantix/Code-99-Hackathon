"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronDown,
  Layers,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import type { MapIncident } from "@/lib/map-points";
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
} from "@/lib/report-labels";
import { RelativeTime } from "@/components/relative-time";
import { ticketRef } from "@/lib/format";
import { GOOGLE_MAPS_MAP_ID, loadGoogleMaps } from "@/lib/google-maps";

type Status = MapIncident["status"];
type Priority = MapIncident["priority"];

const PRIORITY_COLOR: Record<Priority, string> = {
  critical: "#EF4444",
  high: "#F59E0B",
  normal: "#2563EB",
  low: "#64748B",
};

function urgencyColor(incident: MapIncident): string {
  if (incident.status === "resolved" || incident.status === "closed") return "#10B981";
  return PRIORITY_COLOR[incident.priority] ?? "#2563EB";
}

const URGENCY_THEME = {
  critical: { color: "#EF4444", glow: "rgba(239, 68, 68, 0.55)" },
  high: { color: "#F59E0B", glow: "rgba(245, 158, 11, 0.50)" },
  routine: { color: "#2563EB", glow: "rgba(37, 99, 235, 0.45)" },
  resolved: { color: "#10B981", glow: "rgba(16, 185, 129, 0.45)" },
};

const CATEGORY_ICONS: Record<string, string> = {
  power: `<path d="M19 9l-5 7h4l-1 6 5-7h-4l1-6z" fill="#FFFFFF"/>`,
  tree: `<path d="M18 8l-4.5 6h2.8L13 18h4v3h2v-3h4l-3.3-4h2.8L18 8z" fill="#FFFFFF"/>`,
  water: `<path d="M18 8.5s-4.5 4.9-4.5 8a4.5 4.5 0 009 0c0-3.1-4.5-8-4.5-8z" fill="#FFFFFF"/>`,
  hazard: `<path d="M18 9l-6 10.5h12L18 9zm-.8 4h1.6v3.2h-1.6V13zm0 4.2h1.6v1.4h-1.6v-1.4z" fill="#FFFFFF"/>`,
  noise: `<path d="M14 14v4h2.5l3.5 3V11l-3.5 3H14zm8.5 2a3.5 3.5 0 00-1.8-3v6a3.5 3.5 0 001.8-3z" fill="#FFFFFF"/>`,
};

type PinReport = {
  urgency: string;
  category: string;
  title: string;
  barangay: string | null;
  ticketCode: string;
  id: string;
};

function buildPinContent(
  report: PinReport,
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
  `;

  return el;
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
  { key: "normal", label: "Routine", color: "#2563EB" },
  { key: "resolved", label: "Resolved", color: "#10B981" },
];

export function IncidentMap({ incidents, apiKey }: { incidents: MapIncident[]; apiKey: string | null }) {
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [urgency, setUrgency] = useState<string>("all");
  const [category, setCategory] = useState<string>("all");
  const [gpsFilter, setGpsFilter] = useState<"all" | "exact" | "centre">("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [railOpen, setRailOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [rippleOn, setRippleOn] = useState(true);
  const [inViewIds, setInViewIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<DetailReport | null>(null);
  const [mergedGroupId, setMergedGroupId] = useState<string | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [mediaTab, setMediaTab] = useState<"photo" | "video" | "audio">("photo");
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [ready, setReady] = useState(false);
  // Bumped when a new map instance replaces the old one, so the marker sync
  // effect runs again against the new map.
  const [mapGeneration, setMapGeneration] = useState(0);
  const [statusOverrides, setStatusOverrides] = useState<Record<string, Status>>({});

  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const markersMapRef = useRef<Map<string, google.maps.marker.AdvancedMarkerElement>>(new Map());
  const advancedLibRef = useRef<typeof google | null>(null);

  const incidentsWithStatus = useMemo(
    () => incidents.map((i) => ({ ...i, status: statusOverrides[i.id] ?? i.status })),
    [incidents, statusOverrides],
  );

  // The map's "idle" listener is registered once, so it must read the latest
  // incidents from a ref instead of a value captured at mount.
  const incidentsRef = useRef(incidentsWithStatus);
  useEffect(() => {
    incidentsRef.current = incidentsWithStatus;
  }, [incidentsWithStatus]);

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

  // The master ticket whose duplicate bubble was clicked, plus every report
  // merged into it.
  const mergedGroup = useMemo(() => {
    if (!mergedGroupId) return null;
    const master = incidentsWithStatus.find(
      (incident) => incident.id === mergedGroupId,
    );
    if (!master) return null;
    return {
      master,
      duplicates: incidentsWithStatus.filter(
        (incident) => incident.duplicateOf === mergedGroupId,
      ),
    };
  }, [mergedGroupId, incidentsWithStatus]);

  // Pre-select top Critical ticket on mount
  useEffect(() => {
    if (selectedId !== null) return;
    const target =
      incidents.find((i) => i.priority === "critical") ?? incidents[0];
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

  // Init map. Google fixes the colour scheme when a map is constructed, so a
  // theme change tears the instance down and builds a new one.
  useEffect(() => {
    if (!apiKey || !canvasRef.current) return;
    let cancelled = false;

    // Keep the viewport across a rebuild so toggling the theme does not snap
    // the map back to the default centre.
    const previousCentre = mapRef.current?.getCenter();
    const previousZoom = mapRef.current?.getZoom();

    markersMapRef.current.forEach((marker) => {
      marker.map = null;
    });
    markersMapRef.current.clear();
    mapRef.current = null;
    canvasRef.current.innerHTML = "";

    const host = window as unknown as { gm_authFailure?: () => void };
    host.gm_authFailure = () => {
      if (cancelled) return;
      setReady(false);
      setError("Google Maps rejected this API key. Showing coordinate preview instead.");
    };

    loadGoogleMaps(apiKey)
      .then((g) => {
        if (cancelled || !canvasRef.current) return;
        advancedLibRef.current = g;
        const map = new g.maps.Map(canvasRef.current, {
          center: previousCentre
            ? { lat: previousCentre.lat(), lng: previousCentre.lng() }
            : { lat: 10.7015, lng: 122.564 },
          zoom: previousZoom ?? 15,
          mapId: GOOGLE_MAPS_MAP_ID,
          colorScheme: theme === "dark" ? "DARK" : "LIGHT",
          disableDefaultUI: true,
          clickableIcons: false,
        });
        mapRef.current = map;

        map.addListener("idle", () => {
          const bounds = map.getBounds();
          if (!bounds) return;
          const ids = incidentsRef.current
            .filter((inc) => bounds.contains({ lat: inc.latitude, lng: inc.longitude }))
            .map((inc) => inc.id);
          setInViewIds(ids);
        });

        setError(null);
        setReady(true);
        setMapGeneration((value) => value + 1);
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
  }, [apiKey, theme]);

  // Sync markers with the filtered list. Grouping is driven by duplicate
  // status, never by proximity: a master ticket and the reports merged into it
  // share one "Merged reports" bubble at the master's location, and every
  // other report keeps its own pin no matter how close it is to another.
  useEffect(() => {
    const map = mapRef.current;
    const g = advancedLibRef.current;
    if (!ready || !map || !g) return;

    markersMapRef.current.forEach((marker) => {
      marker.map = null;
    });
    markersMapRef.current.clear();

    const visibleIds = new Set(filtered.map((incident) => incident.id));
    const duplicatesByMaster = new Map<string, MapIncident[]>();
    for (const incident of filtered) {
      if (!incident.duplicateOf || !visibleIds.has(incident.duplicateOf)) continue;
      const list = duplicatesByMaster.get(incident.duplicateOf) ?? [];
      list.push(incident);
      duplicatesByMaster.set(incident.duplicateOf, list);
    }

    for (const incident of filtered) {
      // A duplicate merged into a visible master is shown inside that
      // master's bubble rather than as its own pin.
      if (incident.duplicateOf && visibleIds.has(incident.duplicateOf)) continue;

      const merged = duplicatesByMaster.get(incident.id) ?? [];
      if (merged.length > 0) {
        const el = document.createElement("div");
        el.className = "es-cluster";
        el.innerHTML = `
          <div class="es-merged-capsule" role="button" tabindex="0" title="Open the merged reports" aria-label="Merged reports, open the list">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 2 2 7l10 5 10-5-10-5Z" />
              <path d="m2 17 10 5 10-5" />
              <path d="m2 12 10 5 10-5" />
            </svg>
            <span>Merged reports</span>
          </div>`;
        const bubble = new g.maps.marker.AdvancedMarkerElement({
          map,
          position: { lat: incident.latitude, lng: incident.longitude },
          content: el,
          zIndex: 900,
        });
        bubble.addListener("click", () => setMergedGroupId(incident.id));
        markersMapRef.current.set(incident.id, bubble);
        continue;
      }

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
      };
      const el = buildPinContent(report, { isSelected: selected, ripplesOn: rippleOn });

      const am = new g.maps.marker.AdvancedMarkerElement({
        map,
        position: { lat: incident.latitude, lng: incident.longitude },
        content: el,
        zIndex: selected ? 1000 : 10,
      });
      am.addListener("click", () => setSelectedId(incident.id));
      el.addEventListener("mouseenter", () => setHoveredId(incident.id));
      el.addEventListener("mouseleave", () => setHoveredId(null));
      markersMapRef.current.set(incident.id, am);
    }
  }, [filtered, selectedId, ready, rippleOn, incidentsWithStatus, mapGeneration]);

  // pan to selected
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    map.panTo({ lat: selected.latitude, lng: selected.longitude });
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleResolve = async () => {
    if (!selectedId) return;
    setActionError(null);
    setResolving(true);
    try {
      const res = await fetch(`/api/reports/${selectedId}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "resolved", note: "Resolved via map triage." }),
      });
      if (!res.ok) {
        const payload = (await res
          .json()
          .catch(() => null)) as { error?: string } | null;
        setActionError(payload?.error ?? "Could not mark this case resolved.");
        return;
      }
      setStatusOverrides((prev) => ({ ...prev, [selectedId]: "resolved" }));
    } catch {
      setActionError(
        "Could not reach the server. Check your connection and try again.",
      );
    } finally {
      setResolving(false);
    }
  };

  const inViewIncidents = useMemo(
    () => filtered.filter((i) => inViewIds.includes(i.id)),
    [filtered, inViewIds],
  );

  // Search is its own field on the bar, so only the selects count here.
  const activeFilterCount =
    (urgency !== "all" ? 1 : 0) +
    (category !== "all" ? 1 : 0) +
    (gpsFilter !== "all" ? 1 : 0);

  if (!apiKey) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-transparent text-sm text-slate-500">
        Set GOOGLE_MAPS_API_KEY to load the map.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-transparent">
      <div ref={canvasRef} className="absolute inset-0 h-full w-full" />
      {theme === "dark" && (
        <div className="pointer-events-none absolute inset-0 z-[1]" style={{ background: "rgba(15, 23, 42, 0.25)" }} />
      )}
      {!ready && (
        <div className="absolute inset-0 flex items-center justify-center bg-transparent text-sm font-medium text-slate-500">
          Loading map…
        </div>
      )}
      {error && (
        <div className="absolute bottom-4 left-4 rounded-lg bg-white/95 px-3 py-2 text-xs text-slate-600 shadow">
          {error}
        </div>
      )}

      {/* Top-left glass filter bar. Below `lg` it is a single row — a Filters
          toggle beside the search — so a phone keeps most of its map; the rest
          of the controls only drop over the map while the panel is open. From
          `lg` up the panel is `contents`, so its children sit inline in that
          one row exactly as before. */}
      <div className="absolute left-4 right-4 top-16 z-10 rounded-2xl border border-white/60 bg-white/95 px-3 py-2 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md lg:right-auto lg:top-4 lg:max-w-[calc(100%-18rem)] xl:max-w-[calc(100%-21rem)]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-controls="map-filters"
            className={`flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[11px] font-semibold transition lg:hidden ${
              filtersOpen || activeFilterCount > 0
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-700"
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
            {activeFilterCount > 0 && (
              <span className="rounded-full bg-white/20 px-1.5 text-[10px] font-bold leading-4">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${filtersOpen ? "rotate-180" : ""}`}
            />
          </button>

          <div
            id="map-filters"
            className={`${filtersOpen ? "flex" : "hidden"} absolute left-0 right-0 top-[calc(100%+0.5rem)] flex-wrap items-center gap-2 rounded-2xl border border-white/60 bg-white/95 p-3 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md lg:contents`}
          >
            <div className="flex flex-wrap items-center gap-1">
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
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-9 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 outline-none lg:h-auto lg:border-0 lg:bg-transparent lg:px-0"
            >
              <option value="all">All categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
            <select
              value={gpsFilter}
              onChange={(e) => setGpsFilter(e.target.value as "all" | "exact" | "centre")}
              className="h-9 rounded-full border border-slate-200 bg-white px-2.5 text-[11px] font-medium text-slate-600 outline-none lg:h-auto lg:border-0 lg:bg-transparent lg:px-0"
            >
              <option value="all">All precision</option>
              <option value="exact">Exact GPS</option>
              <option value="centre">Barangay Centre</option>
            </select>
            <div className="hidden h-5 w-px bg-slate-200 sm:block" />
          </div>

          <div className="relative min-w-0 flex-1 lg:w-44 lg:flex-none">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ticket or location…"
              className="h-9 w-full rounded-full border border-slate-200 bg-slate-50 pl-7 pr-2 text-[11px] outline-none focus:border-blue-400 focus:bg-white lg:h-7"
            />
          </div>
        </div>
      </div>

      {/* Right in-view rail */}
      <div className="absolute right-4 top-4 z-20 max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-[18rem] overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-[0_8px_24px_-8px_rgba(15,23,42,0.18)] backdrop-blur-md lg:w-60 lg:max-w-none xl:w-72">
        <button
          type="button"
          onClick={() => setRailOpen((v) => !v)}
          aria-expanded={railOpen}
          aria-controls="map-in-view-list"
          className="flex w-full items-center justify-between border-b border-slate-100 px-4 py-2.5 text-left lg:cursor-default"
        >
          <span className="text-[12px] font-semibold text-slate-900">In view</span>
          <span className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-slate-500">{inViewIncidents.length}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 text-slate-400 transition-transform lg:hidden ${railOpen ? "rotate-180" : ""}`}
            />
          </span>
        </button>
        <div
          id="map-in-view-list"
          className={`max-h-[60vh] divide-y divide-slate-100 overflow-y-auto ${railOpen ? "block" : "hidden lg:block"}`}
        >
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
              <span className="shrink-0 text-[10px] text-slate-400">{ticketRef(incident.id).slice(4)}</span>
            </button>
          ))}
          {inViewIncidents.length === 0 && (
            <p className="px-4 py-6 text-center text-[10.5px] text-slate-500">No incidents in view.</p>
          )}
        </div>
      </div>

      {/* Bottom-left case card */}
      {selected && (
        <div className="absolute bottom-4 left-4 z-10 flex max-h-[min(60%,calc(100%-8.5rem))] w-[360px] max-w-[calc(100%-2rem)] flex-col overflow-hidden rounded-2xl border border-white/60 bg-white shadow-[0_18px_40px_-16px_rgba(15,23,42,0.35)] backdrop-blur-md sm:max-h-[calc(100%-2rem)]">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <div className="flex items-center gap-2">
              <span className="rounded bg-slate-900 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold text-white">
                {ticketRef(selected.id)}
              </span>
              <span
                className="rounded px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white"
                style={{ backgroundColor: urgencyColor(selected) }}
              >
                {PRIORITY_LABELS[selected.priority].toUpperCase()}
              </span>
            </div>
            <button onClick={() => { setSelectedId(null); setActionError(null); }} className="text-slate-400 hover:text-slate-700">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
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
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">AI assessment</p>
                  <p className="mt-0.5 line-clamp-3 break-words text-[10.5px] text-slate-700 sm:line-clamp-none">
                    {detail.aiAnalysis?.summary ?? "No AI summary available."}
                  </p>
                  {detail.aiAnalysis?.department && (
                    <p className="mt-0.5 text-[10.5px] text-slate-500">Department: {detail.aiAnalysis.department}</p>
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

          </div>

          <div className="shrink-0 border-t border-slate-100 px-4 py-3">
            {actionError && (
              <p
                role="alert"
                className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[10.5px] font-medium text-red-700"
              >
                {actionError}
              </p>
            )}

            <div className="flex gap-2">
              <button
                onClick={handleResolve}
                disabled={resolving}
                className="flex-1 rounded-lg bg-emerald-600 px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {resolving ? "Resolving…" : "Mark resolved"}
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
      <div
        className={`absolute bottom-4 right-4 z-10 flex-col items-end gap-2 ${selected ? "hidden sm:flex" : "flex"}`}
      >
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
        <div className="rounded-full border border-white/60 bg-white/95 px-3 py-1.5 text-[10.5px] text-slate-500 shadow backdrop-blur-md">
          <span className="mr-2 inline-block h-2 w-2 rounded-full" style={{ background: "#EF4444" }} />Critical
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#F59E0B" }} />High
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#2563EB" }} />Routine
          <span className="mx-2 inline-block h-2 w-2 rounded-full" style={{ background: "#10B981" }} />Resolved
        </div>
      </div>

      {/* Merged reports sheet — opened from a duplicate bubble, never from
          proximity, and it stays grouped at every zoom level. */}
      {mergedGroup && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-sm"
          onClick={() => setMergedGroupId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Merged reports"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-2xl border border-white/70 bg-white shadow-[0_30px_60px_-20px_rgba(15,23,42,0.55)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 bg-violet-50 px-4 py-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-violet-700">
                  <Layers className="h-3 w-3" />
                  Merged reports
                </p>
                <p className="mt-1 text-[11px] leading-4 text-slate-600">
                  The AI matched these sumbongs as one incident in{" "}
                  {mergedGroup.master.barangayName ?? "this barangay"}. Pick a
                  ticket to open it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMergedGroupId(null)}
                aria-label="Close merged reports"
                className="shrink-0 rounded-md p-1 text-slate-400 transition hover:bg-white hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ul className="max-h-[52vh] divide-y divide-slate-100 overflow-y-auto">
              {[mergedGroup.master, ...mergedGroup.duplicates].map(
                (member, index) => (
                  <li key={member.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(member.id);
                        setMergedGroupId(null);
                      }}
                      className="flex w-full items-start gap-2.5 px-4 py-2.5 text-left transition hover:bg-slate-50"
                    >
                      <span
                        className="mt-1 inline-flex h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: urgencyColor(member) }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline gap-1.5">
                          <span className="font-mono text-[10.5px] font-bold text-slate-500">
                            {ticketRef(member.id)}
                          </span>
                          <span className="rounded bg-slate-100 px-1 py-[1px] text-[10px] font-bold uppercase tracking-wide text-slate-500">
                            {index === 0 ? "Master" : "Duplicate"}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] font-medium text-slate-800">
                          {member.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[10.5px] text-slate-400">
                          {member.address} ·{" "}
                          <RelativeTime
                            date={member.createdAt}
                            className="text-[10.5px] text-slate-400"
                          />
                        </span>
                      </span>
                    </button>
                  </li>
                ),
              )}
            </ul>

            <p className="border-t border-slate-100 px-4 py-2 text-[10.5px] leading-4 text-slate-400">
              Resolving the master ticket answers every merged reporter.
            </p>
          </div>
        </div>
      )}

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
