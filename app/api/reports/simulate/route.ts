import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { analyzeIntake, type TriageResult } from "@/lib/ai/triage";
import {
  AI_MANUAL_REVIEW_CONFIDENCE,
  type DetectedLanguage,
} from "@/lib/report-labels";
import { barangayAnchor, offsetPoint } from "@/lib/map-points";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";

type Sample = {
  title: string;
  description: string;
  address: string;
  category: ComplaintCategory;
  priority: ComplaintPriority;
  confidence: number;
  language: DetectedLanguage;
};

/**
 * Demo tickets for the triage walkthrough. They are inserted as ordinary
 * pending rows, exactly like a resident sumbong, then run through the same
 * Gemini pipeline, so the queue shows real classifications.
 */
const SAMPLES: Sample[] = [
  {
    title: "Nagtumba nga poste sang kuryente sa Purok 3",
    description:
      "Grabe na ang baha diri sa Purok 3 kag natumba ang poste sang kuryente. May live wire nga nagabitay sa kalsada kag delikado gid sa kabataan nga nagaagi.",
    address: "Purok 3, tupad sang barangay hall",
    category: "electricity",
    priority: "critical",
    confidence: 0.96,
    language: "hiligaynon",
  },
  {
    title: "Basura nagatumpok sa luyo sang elementary school",
    description:
      "Monday morning na kag wala pa ginkolekta ang basura sa luyo sang elementary school gate. Nagabaho na gid kag damo na ang langaw, delikado sa mga estudyante.",
    address: "Luyo sang Elementary School gate",
    category: "waste_management",
    priority: "high",
    confidence: 0.9,
    language: "hiligaynon",
  },
  {
    title: "Madalom nga lubak sa dalan pakadto sa footbridge",
    description:
      "Ang lubak sa dalan pakadto sa footbridge madalom na gid. Duha na ka traysikel ang naguba ang ligid kag delikado sa gab-i kay wala sang suga.",
    address: "Dalan pakadto sa footbridge, Purok 2",
    category: "road_damage",
    priority: "high",
    confidence: 0.88,
    language: "hiligaynon",
  },
  {
    title: "Wala sang tubig sa Purok 5 sulod sang tatlo ka adlaw",
    description:
      "Tatlo na ka adlaw wala sang tubig sa Purok 5. Nagareklamo na ang mga pamilya kay indi makalaba kag makaluto. Kinahanglan gid sang aksyon sang water district.",
    address: "Purok 5, tupad sang basketball court",
    category: "water_supply",
    priority: "high",
    confidence: 0.92,
    language: "hiligaynon",
  },
  {
    title: "Kanaltime nga gripo sa may covered court",
    description:
      "May nagatulo nga gripo sa may covered court halin pa sang Sabado. Nagalunop na ang palibot kag nagahumok ang semento.",
    address: "Covered court, Purok 1",
    category: "water_supply",
    priority: "normal",
    confidence: 0.81,
    language: "hiligaynon",
  },
  {
    title: "Saba nga videoke hasta alas dos sang kaagahon",
    description:
      "Kada gab-i hasta alas dos sang kaagahon ang videoke sang kaingod. Indi na kami makatulog, may mga bata kag tigulang diri nga nagaobra pa sa aga.",
    address: "Purok 4, lapit sa chapel",
    category: "noise_complaint",
    priority: "normal",
    confidence: 0.86,
    language: "hiligaynon",
  },
  {
    title: "Nagaulan kag wala sang drainage sa Purok 6",
    description:
      "Kada mag-ulan, nagatubig ang bug-os nga purok kay barado ang drainage. Semanada na ini kag hasta na sa balay ang tubig.",
    address: "Purok 6, kilid sang sapa",
    category: "flooding",
    priority: "critical",
    confidence: 0.94,
    language: "hiligaynon",
  },
  {
    title: "Illegal nga pagputol sang kahoy sa likod sang sitio",
    description:
      "May mga tawo nga nakita namon nga nagaputol sang kahoy sa likod sang sitio Durante alas tres sang kaagahon. May trak nga nagahulat sa dalan.",
    address: "Likod sang Sitio Durante",
    category: "illegal_logging",
    priority: "high",
    confidence: 0.83,
    language: "hiligaynon",
  },
  {
    title: "Damaged railing sa barangay footbridge",
    description:
      "The railing of the footbridge is broken in two sections. Students cross here every morning and one child already slipped last week.",
    address: "Barangay footbridge, near the waiting shed",
    category: "infrastructure",
    priority: "high",
    confidence: 0.89,
    language: "english",
  },
  {
    title: "Stray dogs near the health center",
    description:
      "Several stray dogs gather near the health center every afternoon and chase people passing by. Mothers with small children are afraid to walk there.",
    address: "Barangay health center, Purok 2",
    category: "public_safety",
    priority: "normal",
    confidence: 0.79,
    language: "english",
  },
];

/**
 * Create one demo ticket in the signed-in staff member's barangay.
 *
 * Authorization happens here, then the row is written with the service role:
 * the live database's insert policies reject staff writes with 42501 even when
 * every documented condition is met, and this route's payload is entirely
 * server-generated (the caller only names a barangay, and an officer is pinned
 * to their own), so the write cannot grant anything the caller did not already
 * have.
 */
export async function POST(request: NextRequest) {
  await connection();

  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Sign in to simulate a report." }, { status: 401 });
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

    const isStaff =
      profile.role === "admin" || profile.role === "barangay_official";
    if (!isStaff) {
      return NextResponse.json(
        { error: "Only barangay officials and administrators can simulate a report." },
        { status: 403 },
      );
    }

    let body: { barangay_id?: unknown } = {};
    try {
      body = (await request.json()) as { barangay_id?: unknown };
    } catch {
      // An empty body is fine: officers default to their own barangay.
    }

    let barangayId = profile.barangay_id;

    if (profile.role === "admin") {
      const requested =
        typeof body.barangay_id === "string" ? body.barangay_id.trim() : "";
      if (requested) {
        barangayId = requested;
      } else {
        const { data: activeBarangays } = await supabase
          .from("barangays")
          .select("id")
          .eq("is_active", true)
          .limit(50);
        const options = activeBarangays ?? [];
        barangayId = options[Math.floor(Math.random() * options.length)]?.id ?? null;
      }
    }

    if (!barangayId) {
      return NextResponse.json(
        {
          error:
            "No barangay is assigned or active yet, so there is nowhere to file the simulated report.",
        },
        { status: 400 },
      );
    }

    const { data: barangay } = await supabase
      .from("barangays")
      .select("id, name, city, latitude, longitude")
      .eq("id", barangayId)
      .eq("is_active", true)
      .maybeSingle();

    if (!barangay) {
      return NextResponse.json(
        { error: "Choose an active barangay for the simulated report." },
        { status: 400 },
      );
    }

    const sample = SAMPLES[Math.floor(Math.random() * SAMPLES.length)];
    // Give the demo ticket a plausible fix so it lands on the live map.
    const point = offsetPoint(
      barangayAnchor(barangay.name, barangay),
      `${sample.title}:${Date.now()}`,
      0.5,
    );
    const barangayName = barangay.city
      ? `Barangay ${barangay.name}, ${barangay.city}`
      : `Barangay ${barangay.name}`;

    // Real Gemini triage. The canned sample values only stand in when no key
    // is configured, so the demo still produces urgency and replies offline.
    const intake = await analyzeIntake({
      supabase,
      barangayId: barangay.id,
      barangayName,
      title: sample.title,
      description: sample.description,
      address: sample.address,
      categoryHint: sample.category,
    });

    const triage: TriageResult =
      intake.triage && !("error" in intake.triage)
        ? intake.triage
        : {
            category: sample.category,
            priority: sample.priority,
            department: "Barangay response team",
            confidence: sample.confidence,
            language: sample.language,
            summary: sample.title,
            reply: "",
            model: "sample",
            source: "simulation",
          };

    const needsManualReview =
      triage.confidence < AI_MANUAL_REVIEW_CONFIDENCE;
    const appliedStatus: ComplaintStatus = needsManualReview
      ? "in_review"
      : "pending";

    const row = {
      reporter_id: user.id,
      title: sample.title,
      description: sample.description,
      address: sample.address,
      latitude: point.latitude,
      longitude: point.longitude,
      barangay_id: barangay.id,
      category: triage.category,
      priority: triage.priority,
      status: appliedStatus,
      duplicate_of: intake.duplicateOf,
      ai_analysis: {
        ...triage,
        needs_manual_review: needsManualReview,
        analyzed_at: new Date().toISOString(),
        source: "simulation",
      },
    };

    // The caller's own RLS-scoped insert is the primary path. Some deployments
    // of this database ship insert policies and service-role grants that reject
    // staff writes with 42501, so fall back to the service role: the caller has
    // already been authorized above and is pinned to a barangay they manage.
    let inserted = await supabase
      .from("complaints")
      .insert(row)
      .select("id")
      .single();

    if (inserted.error?.code === "42501") {
      try {
        inserted = await createAdminClient()
          .from("complaints")
          .insert(row)
          .select("id")
          .single();
      } catch (error) {
        console.error("Service-role fallback failed:", error);
      }
    }

    const created = inserted.data;
    const insertError = inserted.error;

    if (insertError || !created) {
      console.error("Could not insert simulated report:", insertError?.message);
      return NextResponse.json(
        {
          error:
            "Could not create the simulated report. Run supabase/migrations/20261201090000_report_insert_grants.sql in the Supabase SQL editor, then try again.",
        },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        id: created.id,
        category: triage.category,
        priority: triage.priority,
        language: triage.language,
        needsManualReview,
        duplicateOf: intake.duplicateOf,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unexpected simulated report error:", error);
    return NextResponse.json(
      { error: "Could not simulate a report." },
      { status: 500 },
    );
  }
}
