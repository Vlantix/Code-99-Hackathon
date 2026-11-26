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

    const { data, error } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("is_active", true)
      .order("name");

    if (error) {
      console.error("Could not load active barangays:", error.message);
      return NextResponse.json(
        { error: "Could not load available barangays." },
        { status: 500 },
      );
    }

    return NextResponse.json({ barangays: data });
  } catch (error) {
    console.error("Unexpected barangay lookup error:", error);
    return NextResponse.json(
      { error: "Could not load available barangays." },
      { status: 500 },
    );
  }
}
