import { connection, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Active barangays for the sign-up form.
 *
 * Sign-up runs before there is a session, and the anonymous role has no table
 * privilege on public.barangays (only the policy exists), so the browser cannot
 * read the picker directly. Only public directory fields are returned: no
 * profiles, no reports, no inactive rows.
 */
export async function GET() {
  await connection();

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("barangays")
      .select("id, name, city, latitude, longitude")
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Could not load public barangays:", error.message);
      return NextResponse.json(
        { error: "Could not load available barangays." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        barangays: (data ?? []).map((barangay) => ({
          id: barangay.id,
          name: barangay.name,
          city: barangay.city,
          latitude: barangay.latitude ?? null,
          longitude: barangay.longitude ?? null,
        })),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unexpected public barangay error:", error);
    return NextResponse.json(
      { error: "Could not load available barangays." },
      { status: 500 },
    );
  }
}
