"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LocateFixed, Map, MapPin } from "lucide-react";
import { MapPicker } from "@/components/map-picker";
import { getBrowserPosition } from "@/lib/geo";
import type { BarangayOption } from "@/lib/reports";

function labelFor(barangay: BarangayOption) {
  const name = barangay.name
    .replace(/^(barangays?|baranggays?|brgy\.?|bgy\.?)\s+/i, "")
    .trim();
  return barangay.city ? `Brgy. ${name} (${barangay.city})` : `Brgy. ${name}`;
}

/** Lets a resident choose a barangay by name, device location, or map pin. */
export function BarangaySetting({
  barangays,
  currentBarangayId,
  currentLabel,
  mode = "card",
}: {
  barangays: BarangayOption[];
  currentBarangayId: string | null;
  currentLabel: string | null;
  mode?: "card" | "inline";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(!currentBarangayId);
  const [options, setOptions] = useState(barangays);
  const [selectedId, setSelectedId] = useState(currentBarangayId ?? "");
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const assignFromPoint = async (point: { latitude: number; longitude: number }) => {
    setError(null);
    setMessage(null);
    setSaving(true);

    try {
      const matchResponse = await fetch("/api/barangays/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(point),
      });
      const matchPayload = (await matchResponse.json()) as {
        barangay?: { id: string; name: string; city: string | null };
        error?: string;
      };
      if (!matchResponse.ok || !matchPayload.barangay) {
        throw new Error(matchPayload.error ?? "Could not match this spot to a barangay.");
      }

      const barangay = matchPayload.barangay;
      const saveResponse = await fetch("/api/profile/barangay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barangayId: barangay.id }),
      });
      const savePayload = (await saveResponse.json()) as { error?: string };
      if (!saveResponse.ok) {
        throw new Error(savePayload.error ?? "Could not save your barangay.");
      }

      setOptions((current) =>
        current.some((option) => option.id === barangay.id)
          ? current
          : [...current, { ...barangay, latitude: null, longitude: null }],
      );
      setSelectedId(barangay.id);
      setMessage(`${labelFor({ ...barangay, latitude: null, longitude: null })} saved.`);
      setOpen(false);
      router.refresh();
    } catch (assignmentError) {
      setError(
        assignmentError instanceof Error
          ? assignmentError.message
          : "Could not save your barangay.",
      );
    } finally {
      setSaving(false);
    }
  };

  const locateCurrentBarangay = async () => {
    setError(null);
    setLocating(true);
    try {
      const point = await getBrowserPosition();
      if (point.latitude === null || point.longitude === null) {
        throw new Error("Could not read a location from your device.");
      }
      await assignFromPoint({ latitude: point.latitude, longitude: point.longitude });
    } catch (locationError) {
      setError(
        locationError instanceof Error
          ? locationError.message
          : "Could not get your location. Choose a spot on the map instead.",
      );
    } finally {
      setLocating(false);
    }
  };

  const saveSelectedBarangay = async () => {
    if (!selectedId) {
      setError("Choose a barangay first.");
      return;
    }

    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const response = await fetch("/api/profile/barangay", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ barangayId: selectedId }),
      });
      const payload = (await response.json()) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Could not save your barangay.");
      }

      const selected = options.find((item) => item.id === selectedId);
      setMessage(selected ? `${labelFor(selected)} saved.` : "Barangay saved.");
      setOpen(false);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save your barangay.");
    } finally {
      setSaving(false);
    }
  };

  if (mode === "inline" && !open) {
    return (
      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[10.5px] text-slate-500">
        <MapPin className="h-3 w-3 text-blue-600" />
        <span>
          Your barangay:{" "}
          <span className="font-semibold text-slate-700">{currentLabel ?? "not set"}</span>
        </span>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="font-semibold text-blue-700 underline underline-offset-2 hover:text-blue-800"
        >
          Change
        </button>
      </p>
    );
  }

  return (
    <div
      className={
        mode === "card"
          ? "rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:p-4"
          : "rounded-xl border border-slate-200 bg-white p-4"
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-slate-900">
            <MapPin className="h-3.5 w-3.5 text-blue-600" />
            {currentBarangayId ? "Change your barangay" : "Set your barangay"}
          </p>
          <p className="mt-0.5 max-w-md text-[10.5px] leading-4 text-slate-600">
            {mode === "card"
              ? "Use your location or place a pin. We'll match a barangay and save it for you."
              : "Your barangay decides which desk handles your sumbong. Choose it from the list, use your location, or pick a spot on the map."}
          </p>
        </div>
        {mode === "inline" && (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-[10px] font-semibold text-slate-500 hover:text-slate-700"
          >
            Cancel
          </button>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <select
          value={selectedId}
          onChange={(event) => {
            setSelectedId(event.target.value);
            setMessage(null);
          }}
          aria-label="Choose your barangay"
          className="col-span-2 h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:col-span-1 sm:h-8 sm:max-w-xs"
        >
          <option value="">Select your barangay...</option>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {labelFor(option)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void locateCurrentBarangay()}
          disabled={locating || saving}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 sm:h-8 sm:shrink-0 sm:px-2.5"
        >
          {locating ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <LocateFixed className="h-3 w-3" />
          )}
          {locating ? "Finding you..." : "Use my location"}
        </button>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setMapOpen(true);
          }}
          disabled={saving || locating}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 sm:h-8 sm:shrink-0 sm:px-2.5"
        >
          <Map className="h-3 w-3" />
          Choose on map
        </button>

        <button
          type="button"
          onClick={() => void saveSelectedBarangay()}
          disabled={saving || locating || !selectedId}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-2 text-[10.5px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:shrink-0 sm:px-3"
        >
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
          {saving ? "Saving..." : "Save barangay"}
        </button>
      </div>

      {message && (
        <p role="status" className="mt-2 text-[10px] font-medium text-blue-700">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-[10px] font-medium text-red-700">
          {error}
        </p>
      )}

      {mapOpen && (
        <MapPicker
          title="Choose your area on the map"
          onCancel={() => setMapOpen(false)}
          onConfirm={(point) => {
            setMapOpen(false);
            void assignFromPoint(point);
          }}
        />
      )}
    </div>
  );
}
