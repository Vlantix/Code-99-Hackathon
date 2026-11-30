import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api/admin";
import { isSameOriginRequest } from "@/lib/api/origin";
import { reverseGeocodePlace } from "@/lib/geocode";

/** Name the barangay at a device position, for the add-barangay form. */
export async function POST(request: NextRequest) {
  await connection();

  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Bad request origin." }, { status: 403 });
  }

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json().catch(() => ({}))) as {
      latitude?: unknown;
      longitude?: unknown;
    };
    const latitude = typeof body.latitude === "number" ? body.latitude : NaN;
    const longitude = typeof body.longitude === "number" ? body.longitude : NaN;

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { error: "Enter valid latitude and longitude values." },
        { status: 400 },
      );
    }

    const place = await reverseGeocodePlace({ latitude, longitude });

    return NextResponse.json(
      { place },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unexpected reverse barangay lookup error:", error);
    return NextResponse.json(
      { error: "Could not work out the barangay at that location." },
      { status: 500 },
    );
  }
}
