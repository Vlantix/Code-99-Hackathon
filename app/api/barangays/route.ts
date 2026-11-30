import { connection, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  // This handler reads auth cookies, so it must render per request.
  await connection();

  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to view available barangays." },
        { status: 401 },
      );
    }

    const [barangayResult, profileResult] = await Promise.all([
      supabase.from("barangays").select("*").eq("is_active", true).order("name"),
      supabase
        .from("profiles")
        .select("barangay_id")
        .eq("id", user.id)
        .maybeSingle(),
    ]);

    if (barangayResult.error) {
      console.error(
        "Could not load active barangays:",
        barangayResult.error.message,
      );
      return NextResponse.json(
        { error: "Could not load available barangays." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      barangays: (barangayResult.data ?? []).map((barangay) => ({
        id: barangay.id,
        name: barangay.name,
        city: barangay.city,
        latitude: barangay.latitude ?? null,
        longitude: barangay.longitude ?? null,
      })),
      defaultBarangayId: profileResult.data?.barangay_id ?? null,
    });
  } catch (error) {
    console.error("Unexpected barangay lookup error:", error);
    return NextResponse.json(
      { error: "Could not load available barangays." },
      { status: 500 },
    );
  }
}
