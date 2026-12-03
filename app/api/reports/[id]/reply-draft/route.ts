import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { draftStaffReply } from "@/lib/ai/triage";
import { createClient } from "@/lib/supabase/server";

/**
 * Ask Gemini for another draft reply in the resident's language. Staff-only,
 * scoped to the same barangay rules as triage. Nothing is stored or sent: the
 * officer edits and approves the text before the existing PATCH sends it.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;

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
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to draft a reply." },
        { status: 401 },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role, barangay_id")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError || !profile) {
      return NextResponse.json(
        { error: "Your account profile could not be verified." },
        { status: 403 },
      );
    }

    if (profile.role !== "admin" && profile.role !== "barangay_official") {
      return NextResponse.json(
        { error: "Only barangay officials and administrators can draft replies." },
        { status: 403 },
      );
    }

    const { data: report, error: reportError } = await supabase
      .from("complaints")
      .select("id, title, description, address, category, barangay_id")
      .eq("id", id)
      .maybeSingle();

    if (reportError) {
      console.error("Could not load report for reply draft:", reportError.message);
      return NextResponse.json(
        { error: "Could not load that report." },
        { status: 500 },
      );
    }
    if (!report) {
      return NextResponse.json(
        { error: "That report does not exist." },
        { status: 404 },
      );
    }

    const inScope =
      profile.role === "admin" ||
      (profile.barangay_id !== null &&
        report.barangay_id !== null &&
        report.barangay_id === profile.barangay_id);

    if (!inScope) {
      return NextResponse.json(
        { error: "This report belongs to another barangay." },
        { status: 403 },
      );
    }

    let barangayName = "the barangay";
    if (report.barangay_id) {
      const { data: barangay } = await supabase
        .from("barangays")
        .select("name, city")
        .eq("id", report.barangay_id)
        .maybeSingle();
      if (barangay?.name) {
        barangayName = barangay.city
          ? `Barangay ${barangay.name}, ${barangay.city}`
          : `Barangay ${barangay.name}`;
      }
    }

    let variant = 0;
    try {
      const body = (await request.json()) as { variant?: unknown };
      if (typeof body.variant === "number" && Number.isFinite(body.variant)) {
        variant = Math.abs(Math.trunc(body.variant)) % 3;
      }
    } catch {
      // A missing body simply requests the standard tone.
    }

    const draft = await draftStaffReply(
      {
        title: report.title,
        description: report.description,
        address: report.address,
        category: report.category,
        barangayName,
      },
      variant,
    );

    if (draft === null) {
      return NextResponse.json(
        {
          error:
            "AI drafting is unavailable: GEMINI_API_KEY is not configured on the server.",
        },
        { status: 503 },
      );
    }

    if ("error" in draft) {
      console.error(
        `Reply draft failed for report ${report.id}:`,
        draft.error,
      );
      return NextResponse.json(
        {
          error: `AI drafting failed for this report: ${draft.error}`,
        },
        { status: 503 },
      );
    }

    return NextResponse.json(
      { draft: draft.reply, language: draft.language },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unexpected reply draft error:", error);
    return NextResponse.json(
      { error: "Could not draft a reply." },
      { status: 500 },
    );
  }
}
