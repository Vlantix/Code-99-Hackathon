import { connection, NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Residents choose the barangay they live in. Staff assignments stay with an
 * administrator; the database trigger enforces the same rule.
 */
export async function POST(request: NextRequest) {
  await connection();

  try {
    const origin = request.headers.get("origin");
    if (origin && origin !== request.nextUrl.origin) {
      return NextResponse.json(
        { error: "Invalid request origin." },
        { status: 403 },
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to set your barangay." },
        { status: 401 },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Your account profile could not be verified." },
        { status: 403 },
      );
    }

    if (profile.role !== "citizen") {
      return NextResponse.json(
        {
          error:
            "Staff barangays are assigned by a city administrator in Staff Accounts.",
        },
        { status: 403 },
      );
    }

    let body: { barangayId?: unknown };
    try {
      body = (await request.json()) as { barangayId?: unknown };
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const barangayId =
      typeof body.barangayId === "string" ? body.barangayId.trim() : "";

    if (!barangayId) {
      return NextResponse.json(
        { error: "Choose a barangay." },
        { status: 400 },
      );
    }

    const { data: barangay, error: barangayError } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("id", barangayId)
      .eq("is_active", true)
      .maybeSingle();

    if (barangayError || !barangay) {
      return NextResponse.json(
        { error: "Choose an active barangay from the list." },
        { status: 400 },
      );
    }

    const { error: updateError } = await supabase
      .from("profiles")
      .update({ barangay_id: barangay.id })
      .eq("id", user.id);

    if (updateError) {
      console.error("Could not save the resident barangay:", updateError.message);
      return NextResponse.json(
        {
          error:
            "Could not save your barangay. Ask an administrator to apply the latest database migration.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json({ barangay });
  } catch (error) {
    console.error("Unexpected barangay assignment error:", error);
    return NextResponse.json(
      { error: "Could not save your barangay." },
      { status: 500 },
    );
  }
}
