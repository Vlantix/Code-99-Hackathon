import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { distanceKm } from "@/lib/geo";
import { reverseGeocode } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

type Barangay = {
  id: string;
  name: string;
  city: string | null;
  latitude: number | null;
  longitude: number | null;
};

/** Beyond this the nearest pin is not evidence of which barangay you are in. */
const MAX_DISTANCE_KM = 12;

function normalize(value: string) {
  return value
    .replace(/^(barangays?|baranggays?|brgy\.?|bgy\.?|bray\.?)\s+/i, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/**
 * Identify the barangay for a device location.
 *
 * 1. The nearest barangay that already has a pin, when it is close enough.
 * 2. Otherwise reverse geocode the point and match a barangay named in the
 *    address, which works before any barangay has coordinates.
 */
export async function POST(request: NextRequest) {
  await connection();

  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json(
        { error: "Sign in to detect your barangay." },
        { status: 401 },
      );
    }

    const body = (await request.json()) as {
      latitude?: unknown;
      longitude?: unknown;
    };
    const latitude =
      typeof body.latitude === "number" ? body.latitude : Number.NaN;
    const longitude =
      typeof body.longitude === "number" ? body.longitude : Number.NaN;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { error: "Could not read a valid location from your device." },
        { status: 400 },
      );
    }

    const { data, error } = await supabase
      .from("barangays")
      .select("id, name, city, latitude, longitude")
      .eq("is_active", true);

    if (error) {
      console.error("Could not load barangays for detection:", error.message);
      return NextResponse.json(
        { error: "Could not load barangays right now." },
        { status: 500 },
      );
    }

    const barangays = (data ?? []) as Barangay[];
    if (barangays.length === 0) {
      return NextResponse.json(
        { error: "No active barangays are configured yet. Ask an administrator." },
        { status: 404 },
      );
    }

    const point = { latitude, longitude };
    let nearest: { barangay: Barangay; km: number } | null = null;
    for (const barangay of barangays) {
      const km = distanceKm(point, barangay);
      if (km === null) continue;
      if (!nearest || km < nearest.km) nearest = { barangay, km };
    }

    if (nearest && nearest.km <= MAX_DISTANCE_KM) {
      return NextResponse.json({
        barangay: nearest.barangay,
        distanceKm: Number(nearest.km.toFixed(2)),
        method: "distance",
      });
    }

    const reverse = await reverseGeocode(point);

    if (reverse) {
      const matches = barangays
        .map((barangay) => {
          const core = normalize(barangay.name);
          if (core.length < 3) return null;
          const hit = reverse.names.some(
            (name) =>
              name === core ||
              name === `barangay ${core}` ||
              name === `brgy ${core}` ||
              name === `brgy. ${core}`,
          );
          return hit ? { barangay, core } : null;
        })
        .filter((match): match is { barangay: Barangay; core: string } =>
          Boolean(match),
        )
        .sort((a, b) => b.core.length - a.core.length);

      if (matches.length > 0) {
        const match = matches[0].barangay;
        const km = distanceKm(point, match);
        return NextResponse.json({
          barangay: match,
          distanceKm: km === null ? null : Number(km.toFixed(2)),
          method: "address",
        });
      }
    }

    return NextResponse.json(
      {
        error:
          "We could not match your location to a barangay yet. Pick your barangay from the list, or ask an administrator to set the barangay's location.",
      },
      { status: 404 },
    );
  } catch (error) {
    console.error("Unexpected barangay detection error:", error);
    return NextResponse.json(
      { error: "Could not detect your barangay right now." },
      { status: 500 },
    );
  }
}
