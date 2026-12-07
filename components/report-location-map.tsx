"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { GOOGLE_MAPS_MAP_ID, loadGoogleMaps } from "@/lib/google-maps";

const PIN_PATH =
  "M18 1.5C9.44 1.5 2.5 8.44 2.5 17c0 11.4 15.5 25 15.5 25s15.5-13.6 15.5-25C33.5 8.44 26.56 1.5 18 1.5z";

/**
 * A single pinned location for one report. Coordinates may be the resident's
 * exact fix or the barangay centre (the detail page labels which); either way
 * the same pin markup as the incident map is reused so the two views look alike.
 */
export function ReportLocationMap({
  apiKey,
  latitude,
  longitude,
  color,
  label,
}: {
  apiKey: string | null;
  latitude: number;
  longitude: number;
  color: string;
  label: string;
}) {
  const canvasRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!apiKey || !canvasRef.current || mapRef.current) return;

    let cancelled = false;

    loadGoogleMaps(apiKey)
      .then((g) => {
        if (cancelled || !canvasRef.current) return;

        const map = new g.maps.Map(canvasRef.current, {
          center: { lat: latitude, lng: longitude },
          zoom: 16,
          mapId: GOOGLE_MAPS_MAP_ID,
          colorScheme: "LIGHT",
          disableDefaultUI: true,
          clickableIcons: false,
          gestureHandling: "cooperative",
          keyboardShortcuts: false,
        });
        mapRef.current = map;

        const pin = document.createElement("div");
        pin.className = "esumbong-marker-root";
        pin.style.setProperty("--pin-color", color);
        pin.style.setProperty("--pin-glow", `${color}88`);
        pin.innerHTML = `
          <div class="esumbong-ground-glow"></div>
          <svg class="esumbong-teardrop-svg" width="36" height="44" viewBox="0 0 36 44" aria-hidden="true">
            <path d="${PIN_PATH}" fill="${color}" stroke="#FFFFFF" stroke-width="2.5" stroke-linejoin="round" />
            <circle cx="18" cy="16.5" r="3.6" fill="#FFFFFF" />
          </svg>`;

        new g.maps.marker.AdvancedMarkerElement({
          map,
          position: { lat: latitude, lng: longitude },
          content: pin,
          zIndex: 1,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey, latitude, longitude, color]);

  if (!apiKey || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-1 bg-slate-50 text-slate-500">
        <MapPin className="h-5 w-5 text-slate-400" />
        <p className="text-[10.5px] font-semibold">Map preview unavailable</p>
        <p className="font-mono text-[10px]">
          {latitude.toFixed(5)}, {longitude.toFixed(5)}
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={canvasRef} className="h-full w-full" />
      <span className="pointer-events-none absolute bottom-1.5 left-1.5 max-w-[80%] truncate rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-sm">
        {label}
      </span>
    </div>
  );
}
