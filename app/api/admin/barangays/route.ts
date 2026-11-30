import { connection, NextResponse, type NextRequest } from "next/server";
import { isConfigError, requireAdmin } from "@/lib/api/admin";
import { geocodeBarangay } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

type Barangay = {
  id: string;
  name: string;
  city: string | null;
  is_active: boolean;
  latitude: number | null;
  longitude: number | null;
};

export async function PATCH(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as {
      id?: unknown;
      latitude?: unknown;
      longitude?: unknown;
    };
    const id = typeof body.id === "string" ? body.id : "";
    const latitude = typeof body.latitude === "number" ? body.latitude : NaN;
    const longitude = typeof body.longitude === "number" ? body.longitude : NaN;

    if (!id) {
      return NextResponse.json({ error: "Missing barangay id." }, { status: 400 });
    }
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

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("barangays")
      .update({ latitude, longitude })
      .eq("id", id)
      .select("id, name, city, is_active, latitude, longitude")
      .single();

    if (error) {
      console.error("Could not save barangay coordinates:", error.message);
      return NextResponse.json(
        { error: "Could not save the barangay location." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      barangay: data as Barangay,
      message: `${data.name} can now be matched by GPS.`,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    console.error("Unexpected barangay location error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not save the barangay location.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const body = (await request.json()) as {
      name?: unknown;
      city?: unknown;
    };
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const city = typeof body.city === "string" ? body.city.trim() : "";

    if (name.length < 2 || name.length > 120) {
      return NextResponse.json(
        { error: "Enter a barangay name between 2 and 120 characters." },
        { status: 400 },
      );
    }
    if (city.length > 120) {
      return NextResponse.json(
        { error: "City must be 120 characters or fewer." },
        { status: 400 },
      );
    }

    // Use the verified admin's session rather than the service-role client.
    // RLS already grants admins full barangay access, so this works even when
    // the optional service_role table grants have not been applied.
    const supabase = await createClient();
    let latitude =
      typeof (body as { latitude?: unknown }).latitude === "number"
        ? ((body as { latitude: number }).latitude)
        : null;
    let longitude =
      typeof (body as { longitude?: unknown }).longitude === "number"
        ? ((body as { longitude: number }).longitude)
        : null;

    if (
      (latitude !== null && (latitude < -90 || latitude > 90)) ||
      (longitude !== null && (longitude < -180 || longitude > 180)) ||
      (latitude === null) !== (longitude === null)
    ) {
      return NextResponse.json(
        { error: "Enter valid latitude and longitude values." },
        { status: 400 },
      );
    }

    // Detect the location from the name + city so administrators never have to
    // pin each barangay by hand. Manual coordinates win when they are provided.
    let detected = false;
    if (latitude === null || longitude === null) {
      const location = await geocodeBarangay({ name, city });
      if (location) {
        latitude = location.latitude;
        longitude = location.longitude;
        detected = true;
      }
    }

    const basePayload = { name, city: city || null, is_active: true };
    const coordinates =
      latitude !== null && longitude !== null
        ? { latitude, longitude }
        : null;

    let insertion = await supabase
      .from("barangays")
      .insert(coordinates ? { ...basePayload, ...coordinates } : basePayload)
      .select("*")
      .single();

    // Before the geo migration the columns do not exist. Keep the barangay and
    // let the admin run "Detect missing locations" once it is applied.
    if (
      insertion.error &&
      coordinates &&
      /column .* does not exist/i.test(insertion.error.message)
    ) {
      detected = false;
      insertion = await supabase
        .from("barangays")
        .insert(basePayload)
        .select("*")
        .single();
    }

    const { data, error } = insertion;

    if (error) {
      if (/duplicate|unique|already exists/i.test(error.message)) {
        return NextResponse.json(
          { error: "A barangay with that name already exists." },
          { status: 409 },
        );
      }
      console.error("Could not add barangay:", error.message);
      return NextResponse.json(
        {
          error: /permission denied|row-level security|does not exist/i.test(
            error.message,
          )
            ? "Barangay access is not configured in Supabase. Apply the CivicLink migrations and try again."
            : "Could not add the barangay.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        barangay: data as Barangay,
        message:
          data.latitude !== null
            ? `${data.name} added. Its location was ${
                detected ? "detected automatically" : "saved"
              } for GPS matching.`
            : `${data.name} added, but its location could not be detected yet. Run "Detect missing locations" and then apply the geo migration if you have not.`,
      },
      { status: 201 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Request failed.";
    console.error("Unexpected barangay creation error:", error);
    return NextResponse.json(
      {
        error: isConfigError(message)
          ? message
          : "Could not add the barangay.",
      },
      { status: 500 },
    );
  }
}
