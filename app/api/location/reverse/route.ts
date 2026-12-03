import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { reverseGeocodePlace } from "@/lib/geocode";

/**
 * Turn a device position into a readable street address for the report form.
 * The barangay itself is matched by /api/barangays/detect, which also handles
 * barangays that are not in the directory yet.
 */
export async function POST(request: NextRequest) {
  await connection();

  if (!isSameOriginRequest(request)) {
    return NextResponse.json(
      { error: "Cross-site request refused." },
      { status: 403 },
    );
  }

  try {
    const body = (await request.json()) as {
      latitude?: unknown;
      longitude?: unknown;
    };
    const latitude = Number(body.latitude);
    const longitude = Number(body.longitude);

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { error: "Enter a valid latitude and longitude." },
        { status: 400 },
      );
    }

    const place = await reverseGeocodePlace({ latitude, longitude });
    if (!place) {
      return NextResponse.json(
        { error: "Could not find an address for that spot." },
        { status: 422 },
      );
    }

    return NextResponse.json({
      address: place.label,
      place: { name: place.name, city: place.city },
    });
  } catch (error) {
    console.error("Unexpected reverse address error:", error);
    return NextResponse.json(
      { error: "Could not look up that address right now." },
      { status: 500 },
    );
  }
}
