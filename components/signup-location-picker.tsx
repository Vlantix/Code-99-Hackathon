"use client";

import { useState } from "react";
import { Loader2, LocateFixed, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MapPicker } from "@/components/map-picker";
import {
  GeoPermissionError,
  formatAccuracy,
  getHighAccuracyPosition,
} from "@/lib/geo";

export type SignupLocation = {
  latitude: number;
  longitude: number;
  accuracyMeters: number | null;
  source: "device" | "map";
};

/**
 * Location captured while signing up: either a device fix or a pin the resident
 * places themselves. The coordinates travel with the sign-up metadata so the
 * account starts with the spot it was created at, not just a barangay name.
 */
export function SignupLocationPicker({
  value,
  onChange,
}: {
  value: SignupLocation | null;
  onChange: (location: SignupLocation) => void;
}) {
  const [mapOpen, setMapOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const captureDeviceLocation = async () => {
    setError(null);
    setLocating(true);
    try {
      const fix = await getHighAccuracyPosition({ timeoutMs: 12_000 });
      onChange({
        latitude: fix.latitude,
        longitude: fix.longitude,
        accuracyMeters: Number.isFinite(fix.accuracy) ? fix.accuracy : null,
        source: "device",
      });
    } catch (cause) {
      setError(
        cause instanceof GeoPermissionError
          ? cause.message
          : "Could not read your location. Choose the spot on the map instead.",
      );
    } finally {
      setLocating(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          onClick={() => void captureDeviceLocation()}
          disabled={locating}
          className="h-10 flex-1 gap-1.5 px-2 text-xs"
        >
          {locating ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <LocateFixed className="h-3.5 w-3.5" />
          )}
          Use my location
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => setMapOpen(true)}
          className="h-10 flex-1 gap-1.5 px-2 text-xs"
        >
          <MapPin className="h-3.5 w-3.5" />
          Choose on map
        </Button>
      </div>

      {value ? (
        <p className="text-xs text-muted-foreground" aria-live="polite">
          Selected: {value.latitude.toFixed(6)}, {value.longitude.toFixed(6)}
          {value.accuracyMeters !== null
            ? ` · ${formatAccuracy(value.accuracyMeters)}`
            : ""}
          {value.source === "map" ? " · Map pin" : ""}
        </p>
      ) : (
        <p className="text-xs text-muted-foreground">
          Pick your location on the map or use your device GPS. It is required to
          create your account.
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}

      {mapOpen && (
        <MapPicker
          initial={
            value
              ? { latitude: value.latitude, longitude: value.longitude }
              : null
          }
          title="Pin your location"
          onCancel={() => setMapOpen(false)}
          onConfirm={(point) => {
            setMapOpen(false);
            setError(null);
            onChange({ ...point, accuracyMeters: null, source: "map" });
          }}
        />
      )}
    </div>
  );
}
