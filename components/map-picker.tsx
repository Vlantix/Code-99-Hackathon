"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronLeft,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Target,
} from "lucide-react";
import { getBrowserPosition, type GeoPoint } from "@/lib/geo";

const TILE = 256;
const MIN_ZOOM = 13;
const MAX_ZOOM = 19;
const DEFAULT_ZOOM = 17;
/** Iloilo City centre: the app's home region when nothing else is known. */
const DEFAULT_CENTER = { latitude: 10.7202, longitude: 122.5616 };

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lngToX(longitude: number, zoom: number) {
  return ((longitude + 180) / 360) * 2 ** zoom * TILE;
}

function latToY(latitude: number, zoom: number) {
  const clamped = clamp(latitude, -85, 85);
  const sin = Math.sin((clamped * Math.PI) / 180);
  return (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 2 ** zoom * TILE;
}

function xToLng(x: number, zoom: number) {
  return (x / (2 ** zoom * TILE)) * 360 - 180;
}

function yToLat(y: number, zoom: number) {
  const n = Math.PI - (2 * Math.PI * y) / (2 ** zoom * TILE);
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

function resolvedCenter(initial: GeoPoint | null | undefined) {
  if (
    initial &&
    typeof initial.latitude === "number" &&
    typeof initial.longitude === "number" &&
    Number.isFinite(initial.latitude) &&
    Number.isFinite(initial.longitude)
  ) {
    return { latitude: initial.latitude, longitude: initial.longitude };
  }
  return DEFAULT_CENTER;
}

/**
 * Drag-and-zoom map picker built on OpenStreetMap raster tiles.
 *
 * It needs no API key and no third-party script, so it works even when the
 * Google Maps key is rejected (billing off), and it is far more accurate than
 * a coarse device fix: the pin sits exactly where the user places it.
 */
export function MapPicker({
  initial = null,
  title = "Pick the exact spot",
  onCancel,
  onConfirm,
}: {
  initial?: GeoPoint | null;
  title?: string;
  onCancel: () => void;
  onConfirm: (point: { latitude: number; longitude: number }) => void;
}) {
  const start = useMemo(() => resolvedCenter(initial), [initial]);
  const [zoom, setZoom] = useState(DEFAULT_ZOOM);
  const [view, setView] = useState(() => ({
    x: lngToX(start.longitude, DEFAULT_ZOOM),
    y: latToY(start.latitude, DEFAULT_ZOOM),
  }));
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [locating, setLocating] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const boxRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{ x: number; y: number } | null>(null);
  const pinDescId = "map-picker-pin-coords";
  const worldSize = 2 ** zoom * TILE;

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const measure = () =>
      setSize({ width: box.clientWidth, height: box.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const tiles = useMemo(() => {
    if (size.width === 0 || size.height === 0) return [];
    const left = view.x - size.width / 2;
    const top = view.y - size.height / 2;
    const firstX = Math.floor(left / TILE);
    const lastX = Math.floor((left + size.width) / TILE);
    const firstY = Math.floor(top / TILE);
    const lastY = Math.floor((top + size.height) / TILE);
    const count = 2 ** zoom;
    const nextTiles: {
      key: string;
      src: string;
      left: number;
      top: number;
    }[] = [];

    for (let x = firstX; x <= lastX; x += 1) {
      for (let y = firstY; y <= lastY; y += 1) {
        if (y < 0 || y >= count) continue;
        const wrapped = ((x % count) + count) % count;
        nextTiles.push({
          key: `${zoom}/${x}/${y}`,
          src: `https://tile.openstreetmap.org/${zoom}/${wrapped}/${y}.png`,
          left: x * TILE - left,
          top: y * TILE - top,
        });
      }
    }

    return nextTiles;
  }, [view, size, zoom]);

  const changeZoom = useCallback(
    (delta: number) => {
      const next = clamp(zoom + delta, MIN_ZOOM, MAX_ZOOM);
      if (next === zoom) return;
      const factor = 2 ** (next - zoom);
      setView((current) => ({
        x: current.x * factor,
        y: current.y * factor,
      }));
      setZoom(next);
    },
    [zoom],
  );

  const onWheel = useCallback(
    (event: React.WheelEvent<HTMLDivElement>) => {
      event.preventDefault();
      const direction = event.deltaY < 0 ? 1 : -1;
      changeZoom(direction);
    },
    [changeZoom],
  );

  useEffect(() => {
    document.body.style.userSelect = dragging ? "none" : "";
    document.body.style.webkitUserSelect = dragging ? "none" : "";
    return () => {
      document.body.style.userSelect = "";
      document.body.style.webkitUserSelect = "";
    };
  }, [dragging]);

  const centerOnDevice = async () => {
    setLocating(true);
    setNote(null);
    try {
      const point = await getBrowserPosition();
      if (
        typeof point.latitude !== "number" ||
        typeof point.longitude !== "number"
      ) {
        throw new Error("no fix");
      }
      setView({
        x: lngToX(point.longitude, zoom),
        y: latToY(point.latitude, zoom),
      });
      setNote("Centred on your device. Drag to fine-tune the exact spot.");
    } catch {
      setNote(
        "Your browser would not share a location. Drag the map to the spot instead.",
      );
    } finally {
      setLocating(false);
    }
  };

  const point = {
    latitude: yToLat(view.y, zoom),
    longitude: xToLng(view.x, zoom),
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/50 p-3"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="map-picker-title"
        className="w-full max-w-[560px] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-start gap-2.5 px-4 pt-4">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50">
            <MapPin className="h-4 w-4 text-blue-600" />
          </span>
          <div className="min-w-0">
            <h2
              id="map-picker-title"
              className="text-[13px] font-extrabold tracking-tight text-slate-900"
            >
              {title}
            </h2>
            <p className="mt-1 text-[10.5px] leading-4 text-slate-600">
              Drag the map to move the pin. Use the buttons or mouse wheel to
              zoom in and out, then place the pin exactly where it belongs.
            </p>
          </div>
        </div>

        <div className="mt-3 px-4">
          <div
            ref={boxRef}
            onWheel={onWheel}
            onPointerDown={(event) => {
              dragRef.current = { x: event.clientX, y: event.clientY };
              setDragging(true);
              event.currentTarget.setPointerCapture?.(event.pointerId);
            }}
            onPointerMove={(event) => {
              const previous = dragRef.current;
              if (!previous) return;
              const dx = event.clientX - previous.x;
              const dy = event.clientY - previous.y;
              dragRef.current = { x: event.clientX, y: event.clientY };
              setView((current) => ({
                x: current.x - dx,
                y: clamp(current.y - dy, 0, worldSize),
              }));
            }}
            onPointerUp={(event) => {
              dragRef.current = null;
              setDragging(false);
              try {
                event.currentTarget.releasePointerCapture(event.pointerId);
              } catch {
                // The pointer was never captured; nothing to release.
              }
            }}
            onPointerLeave={() => {
              if (!dragRef.current) return;
              dragRef.current = null;
              setDragging(false);
            }}
            onPointerCancel={() => {
              dragRef.current = null;
              setDragging(false);
            }}
            className={`relative h-[300px] w-full touch-none overflow-hidden rounded-lg border border-slate-200 bg-slate-100 select-none ${
              dragging ? "cursor-grabbing" : "cursor-grab"
            }`}
          >
            {tiles.map((tile) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={tile.key}
                src={tile.src}
                alt=""
                draggable={false}
                loading="eager"
                className="pointer-events-none absolute h-[256px] w-[256px] max-w-none"
                style={{ left: tile.left, top: tile.top }}
              />
            ))}

            <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
              <span
                className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-[#2563eb] shadow-lg"
                aria-label="Pin on the exact spot"
                aria-describedby={pinDescId}
              >
                <MapPin className="h-4 w-4 text-white" />
              </span>
            </div>
            <span id={pinDescId} className="sr-only">
              Pin on the exact spot you choose. Drag the map to place it and
              use zoom controls to adjust the view.
            </span>

            <div className="absolute right-2 top-2 flex flex-col gap-1">
              <button
                type="button"
                onClick={() => changeZoom(1)}
                disabled={zoom >= MAX_ZOOM}
                aria-label="Zoom in"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => changeZoom(-1)}
                disabled={zoom <= MIN_ZOOM}
                aria-label="Zoom out"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void centerOnDevice()}
                disabled={locating}
                aria-label="Centre on my device location"
                aria-describedby={pinDescId}
                className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-40"
              >
                {locating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Target className="h-3.5 w-3.5" />
                )}
              </button>
            </div>

            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
              className="absolute bottom-1 left-1 rounded bg-white/85 px-1 text-[10px] font-medium text-slate-600 hover:underline"
            >
              © OpenStreetMap
            </a>
          </div>

          <p className="mt-2 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-600">
            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold text-slate-800">
              {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
            </span>
            <span className="text-slate-400">zoom {zoom}</span>
          </p>

          {note && (
            <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[10.5px] leading-4 text-slate-600">
              {note}
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center justify-end gap-2 border-t border-slate-100 px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-3 text-[10.5px] font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronLeft className="h-3 w-3" />
            Back
          </button>
          <button
            type="button"
            onClick={() => onConfirm(point)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#2563eb] px-3 text-[10.5px] font-bold text-white transition hover:bg-blue-700"
          >
            <Check className="h-3 w-3" />
            Use this spot
          </button>
        </div>
      </div>
    </div>
  );
}
