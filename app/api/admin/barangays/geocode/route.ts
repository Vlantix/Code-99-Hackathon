import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api/admin";
import { geocodeBarangay } from "@/lib/geocode";
import { createClient } from "@/lib/supabase/server";

// Nominatim allows one request per second, so each call geocodes a small
// batch and the client repeats it until `remaining` reaches zero.
const BATCH_SIZE = 3;
const DELAY_MS = 1100;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function POST(request: NextRequest) {
  await connection();

  try {
    const authorized = await requireAdmin(request);
    if (authorized.error) return authorized.error;

    const supabase = await createClient();
    const { data: pending, error } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("is_active", true)
      .is("latitude", null)
      .limit(BATCH_SIZE);

    if (error) {
      const missingColumns = /column .* does not exist/i.test(error.message);
      return NextResponse.json(
        {
          error: missingColumns
            ? "Apply the barangay geo migration before detecting locations."
            : "Could not load barangays.",
        },
        { status: missingColumns ? 400 : 500 },
      );
    }

    let updated = 0;
    let failed = 0;

    for (const barangay of pending ?? []) {
      const location = await geocodeBarangay({
        name: barangay.name,
        city: barangay.city,
      });

      if (!location) {
        failed += 1;
        await sleep(DELAY_MS);
        continue;
      }

      const { error: updateError } = await supabase
        .from("barangays")
        .update({
          latitude: location.latitude,
          longitude: location.longitude,
        })
        .eq("id", barangay.id);

      if (updateError) {
        failed += 1;
      } else {
        updated += 1;
      }

      await sleep(DELAY_MS);
    }

    const { count: remaining } = await supabase
      .from("barangays")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true)
      .is("latitude", null);

    return NextResponse.json({
      updated,
      failed,
      remaining: remaining ?? 0,
    });
  } catch (error) {
    console.error("Unexpected barangay geocoding error:", error);
    return NextResponse.json(
      { error: "Could not detect barangay locations right now." },
      { status: 500 },
    );
  }
}
