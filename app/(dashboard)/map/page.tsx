"use client";

import { useState, useMemo } from "react";
import Link from "next/link";
import {
  Map as MapIcon,
  MapPin,
  Layers,
  ZoomIn,
  ZoomOut,
  Compass,
  AlertTriangle,
  ArrowRight,
  Filter,
  Info,
  ExternalLink,
} from "lucide-react";
import { mockComplaints } from "@/lib/mock-data";
import { Complaint, PriorityLevel, ComplaintCategory } from "@/lib/types";
import { PriorityBadge } from "@/components/priority-badge";
import { StatusBadge } from "@/components/status-badge";
import { CategoryIcon, categoryConfig } from "@/components/category-icon";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select } from "@/components/ui/select";

const CATEGORIES: { label: string; value: string }[] = [
  { label: "All Categories", value: "all" },
  { label: "Road Damage", value: "road_damage" },
  { label: "Flooding", value: "flooding" },
  { label: "Electricity", value: "electricity" },
  { label: "Water Supply", value: "water_supply" },
  { label: "Waste Management", value: "waste_management" },
  { label: "Public Safety", value: "public_safety" },
  { label: "Illegal Logging", value: "illegal_logging" },
  { label: "Noise Complaint", value: "noise_complaint" },
  { label: "Infrastructure", value: "infrastructure" },
  { label: "Other", value: "other" },
];

// Helper to project lat/lng onto a 10%-90% coordinate box
function getPinCoordinates(complaint: Complaint, index: number) {
  // Deterministic fallback positions spread out evenly across the styled map
  const fallbackCoords = [
    { left: 32, top: 28 },
    { left: 48, top: 62 },
    { left: 24, top: 68 },
    { left: 42, top: 40 },
    { left: 65, top: 35 },
    { left: 78, top: 58 },
    { left: 18, top: 45 },
    { left: 55, top: 75 },
    { left: 72, top: 22 },
    { left: 38, top: 82 },
  ];

  return fallbackCoords[index % fallbackCoords.length];
}

const pinColorMap: Record<
  PriorityLevel,
  {
    bg: string;
    border: string;
    ring: string;
    shadow: string;
    pingBg: string;
  }
> = {
  critical: {
    bg: "bg-red-500",
    border: "border-white dark:border-zinc-900",
    ring: "ring-red-500/50",
    shadow: "shadow-red-500/50",
    pingBg: "bg-red-400",
  },
  high: {
    bg: "bg-amber-500",
    border: "border-white dark:border-zinc-900",
    ring: "ring-amber-500/50",
    shadow: "shadow-amber-500/50",
    pingBg: "bg-amber-400",
  },
  normal: {
    bg: "bg-blue-500",
    border: "border-white dark:border-zinc-900",
    ring: "ring-blue-500/50",
    shadow: "shadow-blue-500/50",
    pingBg: "bg-blue-400",
  },
  low: {
    bg: "bg-emerald-500",
    border: "border-white dark:border-zinc-900",
    ring: "ring-emerald-500/50",
    shadow: "shadow-emerald-500/50",
    pingBg: "bg-emerald-400",
  },
};

export default function IncidentMapPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedComplaint, setSelectedComplaint] = useState<Complaint | null>(
    mockComplaints[0] || null
  );
  const [hoveredComplaint, setHoveredComplaint] = useState<Complaint | null>(
    null
  );

  const filteredComplaints = useMemo(() => {
    if (selectedCategory === "all") return mockComplaints;
    return mockComplaints.filter((c) => c.category === selectedCategory);
  }, [selectedCategory]);

  const activeComplaint = hoveredComplaint || selectedComplaint;

  return (
    <div className="space-y-6 animate-fade-in pb-16">
      {/* Title & Stats */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground">
              Community Incident Map
            </h1>
            <Badge
              variant="outline"
              className="text-xs px-2.5 py-0.5 font-bold rounded-full bg-primary/10 text-primary border-primary/20"
            >
              {filteredComplaints.length} active pins
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Real-time visual geospatial representation of civic hazards and municipal dispatches.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button asChild size="sm" className="gap-2 shadow-sm font-semibold">
            <Link href="/reports/submit">
              <MapPin className="h-4 w-4" />
              <span>Report at Location</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Main Grid: Map Canvas (2 cols) & Sidebar (1 col) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-start">
        {/* Left Column (2 Cols): Interactive Map Canvas */}
        <div className="lg:col-span-2 space-y-4">
          <div className="relative w-full h-[540px] sm:h-[620px] rounded-2xl overflow-hidden border border-border/80 shadow-inner bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 select-none">
            {/* Styled Map Background Grid & Roads Pattern */}
            <div
              className="absolute inset-0 opacity-25"
              style={{
                backgroundImage: `radial-gradient(circle at 1px 1px, rgba(255,255,255,0.2) 1px, transparent 0)`,
                backgroundSize: "32px 32px",
              }}
            />

            {/* Stylized River Waterway */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none opacity-30"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M-50,220 C150,180 250,380 450,320 C650,260 750,420 950,390"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="28"
                strokeLinecap="round"
              />
              <path
                d="M-50,220 C150,180 250,380 450,320 C650,260 750,420 950,390"
                fill="none"
                stroke="#0284c7"
                strokeWidth="14"
                strokeLinecap="round"
              />

              {/* Major Highway Corridors */}
              <line
                x1="20%"
                y1="0%"
                x2="80%"
                y2="100%"
                stroke="#f59e0b"
                strokeWidth="4"
                strokeDasharray="8 6"
                opacity="0.4"
              />
              <line
                x1="0%"
                y1="45%"
                x2="100%"
                y2="55%"
                stroke="#cbd5e1"
                strokeWidth="3"
                opacity="0.3"
              />
              <circle
                cx="50%"
                cy="50%"
                r="180"
                fill="none"
                stroke="#6366f1"
                strokeWidth="1"
                strokeDasharray="4 8"
                opacity="0.3"
              />
            </svg>

            {/* Metro District Labels */}
            <div className="absolute top-6 left-6 pointer-events-none text-white/50 text-xs font-mono font-semibold tracking-wider">
              DISTRICT 2 • COMMONWEALTH
            </div>
            <div className="absolute bottom-6 left-6 pointer-events-none text-white/50 text-xs font-mono font-semibold tracking-wider">
              DISTRICT 1 • POBLACION / MAKATI
            </div>
            <div className="absolute top-6 right-6 pointer-events-none text-white/50 text-xs font-mono font-semibold tracking-wider">
              DISTRICT 3 • KATIPUNAN
            </div>

            {/* Compass Rose */}
            <div className="absolute bottom-6 right-6 flex items-center gap-1.5 p-2 rounded-xl bg-black/40 backdrop-blur-md border border-white/10 text-white/70 text-xs">
              <Compass className="h-4 w-4 text-primary animate-spin-slow" />
              <span className="font-mono text-[10px]">N 14.5995° E 120.9842°</span>
            </div>

            {/* Zoom Controls Overlay */}
            <div className="absolute top-6 right-6 flex flex-col gap-1 z-10">
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white shadow transition-colors"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="flex h-8 w-8 items-center justify-center rounded-lg bg-black/60 hover:bg-black/80 backdrop-blur-md border border-white/10 text-white shadow transition-colors"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
            </div>

            {/* Map Pin Markers */}
            {filteredComplaints.map((complaint, idx) => {
              const coords = getPinCoordinates(complaint, idx);
              const colorInfo =
                pinColorMap[complaint.priority] || pinColorMap.normal;
              const isSelected = selectedComplaint?.id === complaint.id;

              return (
                <div
                  key={complaint.id}
                  style={{ left: `${coords.left}%`, top: `${coords.top}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 z-20 group cursor-pointer"
                  onClick={() => setSelectedComplaint(complaint)}
                  onMouseEnter={() => setHoveredComplaint(complaint)}
                  onMouseLeave={() => setHoveredComplaint(null)}
                >
                  {/* Radar ping animation for critical */}
                  {complaint.priority === "critical" && (
                    <span
                      className={`absolute inline-flex h-8 w-8 -top-2 -left-2 rounded-full ${colorInfo.pingBg} opacity-75 animate-ping`}
                    />
                  )}

                  {/* Pin Dot */}
                  <div
                    className={`relative flex items-center justify-center h-6 w-6 rounded-full border-2 ${
                      colorInfo.border
                    } ${colorInfo.bg} shadow-lg ${colorInfo.shadow} transition-transform duration-200 group-hover:scale-125 ${
                      isSelected ? "scale-125 ring-4 " + colorInfo.ring : ""
                    }`}
                  >
                    <div className="h-2 w-2 rounded-full bg-white" />
                  </div>

                  {/* Tooltip Hover Bubble */}
                  <div className="pointer-events-none absolute bottom-8 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-200 z-30 min-w-[200px] max-w-[260px] p-2.5 rounded-xl bg-popover/95 backdrop-blur-md border border-border shadow-xl text-left">
                    <div className="flex items-center justify-between gap-1 mb-1">
                      <PriorityBadge priority={complaint.priority} />
                      <span className="text-[10px] text-muted-foreground font-mono">
                        {complaint.id}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-foreground line-clamp-1">
                      {complaint.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                      {complaint.location.address}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Bottom Floating Active Pin Banner */}
            {activeComplaint && (
              <div className="absolute bottom-6 left-6 right-20 sm:right-auto sm:max-w-md p-3.5 rounded-xl bg-card/95 backdrop-blur-md border border-border shadow-2xl z-30 flex items-start justify-between gap-3 animate-slide-up">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={activeComplaint.priority} />
                    <StatusBadge status={activeComplaint.status} />
                  </div>
                  <h4 className="text-xs sm:text-sm font-bold text-foreground line-clamp-1">
                    {activeComplaint.title}
                  </h4>
                  <p className="text-[11px] text-muted-foreground line-clamp-1 flex items-center gap-1">
                    <MapPin className="h-3 w-3 text-primary shrink-0" />
                    <span>{activeComplaint.location.address}</span>
                  </p>
                </div>
                <Button
                  asChild
                  size="sm"
                  variant="outline"
                  className="shrink-0 h-8 text-xs font-semibold gap-1 bg-background"
                >
                  <Link href={`/reports/${activeComplaint.id}`}>
                    <span>Details</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </Button>
              </div>
            )}
          </div>

          {/* Interactive Map Note */}
          <div className="p-3.5 rounded-xl border border-border bg-card/60 flex items-center gap-3 text-xs text-muted-foreground">
            <Info className="h-4 w-4 text-primary shrink-0" />
            <span>
              <strong>Notice:</strong> Interactive map integration coming soon —
              powered by high-resolution OpenStreetMap &amp; Mapbox vector tiles
              with live GPS satellite telemetry.
            </span>
          </div>
        </div>

        {/* Right Column (1 Col): Incidents List & Legend */}
        <div className="space-y-6">
          {/* Priority Legend Card */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <CardTitle className="text-sm font-bold uppercase tracking-wider text-muted-foreground">
                Priority Color Legend
              </CardTitle>
            </CardHeader>
            <CardContent className="p-4 grid grid-cols-2 gap-3 text-xs">
              <div className="flex items-center gap-2.5">
                <span className="flex h-3.5 w-3.5 rounded-full bg-red-500 ring-2 ring-red-400/40" />
                <span className="font-semibold text-foreground">Critical (Red)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-3.5 w-3.5 rounded-full bg-amber-500 ring-2 ring-amber-400/40" />
                <span className="font-semibold text-foreground">High (Orange)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-3.5 w-3.5 rounded-full bg-blue-500 ring-2 ring-blue-400/40" />
                <span className="font-semibold text-foreground">Normal (Blue)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex h-3.5 w-3.5 rounded-full bg-emerald-500 ring-2 ring-emerald-400/40" />
                <span className="font-semibold text-foreground">Low (Green)</span>
              </div>
            </CardContent>
          </Card>

          {/* Incidents List with Filter */}
          <Card className="border-border/70 shadow-sm">
            <CardHeader className="pb-3 border-b border-border/50">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base font-bold text-foreground">
                    Incidents in View
                  </CardTitle>
                  <Badge variant="outline" className="text-xs font-semibold">
                    {filteredComplaints.length}
                  </Badge>
                </div>

                {/* Filter dropdown */}
                <div className="relative">
                  <Select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="h-9 text-xs bg-background"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0 divide-y divide-border/50 max-h-[460px] overflow-y-auto">
              {filteredComplaints.map((complaint) => {
                const isSelected = selectedComplaint?.id === complaint.id;

                return (
                  <div
                    key={complaint.id}
                    onClick={() => setSelectedComplaint(complaint)}
                    className={`p-3.5 transition-colors cursor-pointer hover:bg-muted/50 ${
                      isSelected ? "bg-primary/5 border-l-4 border-l-primary" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1 flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <PriorityBadge priority={complaint.priority} />
                          <StatusBadge status={complaint.status} />
                        </div>
                        <h4 className="text-xs sm:text-sm font-semibold text-foreground truncate">
                          {complaint.title}
                        </h4>
                        <p className="text-[11px] text-muted-foreground truncate flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-muted-foreground shrink-0" />
                          <span>{complaint.location.address}</span>
                        </p>
                      </div>

                      <Button
                        asChild
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-muted-foreground shrink-0"
                      >
                        <Link href={`/reports/${complaint.id}`}>
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                      </Button>
                    </div>
                  </div>
                );
              })}

              {filteredComplaints.length === 0 && (
                <div className="p-6 text-center text-xs text-muted-foreground">
                  No incidents found for this category filter.
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
