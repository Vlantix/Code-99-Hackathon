"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, LocateFixed, MapPin } from "lucide-react";
import { useLocationPrompt } from "@/components/location-dialog";
import type { BarangayOption } from "@/lib/reports";

function labelFor(barangay: BarangayOption) {
  // Stored names often already start with "Barangay", so avoid "Brgy. Barangay".
  const name = barangay.name
    .replace(/^(barangays?|baranggays?|brgy\.?|bgy\.?)\s+/i, "")
    .trim();
  return barangay.city ? `Brgy. ${name} (${barangay.city})` : `Brgy. ${name}`;
}

/**
 * Lets a resident pick the barangay they live in, or detect it from the
 * device location and choose the nearest barangay with coordinates.
 */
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
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const location = useLocationPrompt();

  const detectNearest = async () => {
    setError(null);
    setMessage(null);

    setLocating(true);
    try {
      const position = await location.requestLocation();
      // The user closed the permission dialog.
      if (!position || position.latitude === null || position.longitude === null) {
        return;
      }
      // The server matches the point against barangay pins and, when no pins
      // exist yet, against the barangay named in the reverse-geocoded address.
      const response = await fetch("/api/barangays/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(position),
      });
      const payload = (await response.json()) as {
        barangay?: { id: string; name: string; city: string | null };
        distanceKm?: number | null;
        error?: string;
      };

      if (!response.ok || !payload.barangay) {
        throw new Error(
          payload.error ?? "Could not match your location to a barangay.",
        );
      }

      // Detection can add a barangay that was not configured before, so make
      // sure the list offers it before it is selected.
      setOptions((current) =>
        current.some((option) => option.id === payload.barangay!.id)
          ? current
          : [
              ...current,
              {
                id: payload.barangay!.id,
                name: payload.barangay!.name,
                city: payload.barangay!.city,
                latitude: null,
                longitude: null,
              },
            ],
      );
      setSelectedId(payload.barangay.id);
      const label = labelFor({
        ...payload.barangay,
        latitude: null,
        longitude: null,
      });
      setMessage(
        typeof payload.distanceKm === "number"
          ? `Detected: ${label} · ${payload.distanceKm.toFixed(1)} km away. Save to confirm.`
          : `Detected from your address: ${label}. Save to confirm.`,
      );
    } catch (locateError) {
      setError(
        locateError instanceof Error
          ? locateError.message
          : "Could not read your location. Choose your barangay below.",
      );
    } finally {
      setLocating(false);
    }
  };

  const save = async () => {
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

      const chosen = options.find((item) => item.id === selectedId);
      setMessage(
        chosen ? `${labelFor(chosen)} saved.` : "Barangay saved.",
      );
      setOpen(false);
      router.refresh();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Could not save your barangay.",
      );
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
          <span className="font-semibold text-slate-700">
            {currentLabel ?? "not set"}
          </span>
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
              ? "Choose where you live so your sumbong reaches the right barangay desk."
              : "Your barangay decides which desk handles your sumbong. Use your location to match the nearest one, or pick it yourself. If yours is not listed, an administrator still has to add it in Staff Accounts."}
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

      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <select
          value={selectedId}
          onChange={(event) => {
            setSelectedId(event.target.value);
            setMessage(null);
          }}
          aria-label="Choose your barangay"
          className="col-span-2 h-9 w-full cursor-pointer rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 sm:col-span-1 sm:h-8 sm:max-w-xs"
          style={{ cursor: "pointer" }}
        >
          <option value="" style={{ cursor: "pointer" }}>Select your barangay...</option>
          {options.map((option) => (
            <option key={option.id} value={option.id} style={{ cursor: "pointer" }}>
              {labelFor(option)}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void detectNearest()}
          disabled={locating}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[10.5px] font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-60 sm:h-8 sm:shrink-0 sm:px-2.5"
        >
          {locating ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <LocateFixed className="h-3 w-3" />
          )}
          Use my location
        </button>

        <button
          type="button"
          onClick={() => void save()}
          disabled={saving || !selectedId}
          className="inline-flex h-9 min-w-0 items-center justify-center gap-1.5 rounded-lg bg-[#2563eb] px-2 text-[10.5px] font-bold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:h-8 sm:shrink-0 sm:px-3"
        >
          {saving ? <Loader2 className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
          Save barangay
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

      {location.locationDialog}
    </div>
  );
}
