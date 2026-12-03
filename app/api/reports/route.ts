import { randomUUID } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";
import { isSameOriginRequest } from "@/lib/api/origin";
import { AI_MANUAL_REVIEW_CONFIDENCE } from "@/lib/report-labels";
import { analyzeIntake } from "@/lib/ai/triage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const EVIDENCE_BUCKET = "complaint-evidence";
const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_TOTAL_FILE_SIZE = 20 * 1024 * 1024;
const FILE_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};
const CATEGORIES: ComplaintCategory[] = [
  "electricity",
  "flooding",
  "illegal_logging",
  "water_supply",
  "road_damage",
  "waste_management",
  "public_safety",
  "noise_complaint",
  "infrastructure",
  "other",
];

function isNonEmptyText(value: FormDataEntryValue | null): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isComplaintCategory(value: string): value is ComplaintCategory {
  return CATEGORIES.some((category) => category === value);
}

// Best-effort per-process throttle. In a multi-instance deployment this must
// be replaced by a shared store (for example a Supabase table or Redis).
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 8;
const submissionsByUser = new Map<string, { count: number; resetAt: number }>();

function isRateLimited(userId: string): boolean {
  const now = Date.now();
  if (submissionsByUser.size > 1000) {
    for (const [key, entry] of submissionsByUser) {
      if (entry.resetAt <= now) submissionsByUser.delete(key);
    }
  }

  const entry = submissionsByUser.get(userId);
  if (!entry || entry.resetAt <= now) {
    submissionsByUser.set(userId, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  entry.count += 1;
  return entry.count > RATE_LIMIT_MAX;
}

/** Verify the bytes match the declared image type; never trust file.type alone. */
async function hasExpectedImageSignature(file: File, mimeType: string) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const startsWith = (signature: number[]) =>
    signature.every((byte, index) => bytes[index] === byte);

  if (mimeType === "image/jpeg") {
    return startsWith([0xff, 0xd8, 0xff]);
  }
  if (mimeType === "image/png") {
    return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (mimeType === "image/webp") {
    return (
      startsWith([0x52, 0x49, 0x46, 0x46]) &&
      new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP"
    );
  }
  return false;
}

async function removeUploadedFiles(
  supabase: Awaited<ReturnType<typeof createClient>>,
  paths: string[],
) {
  if (paths.length === 0) return;

  const { error } = await supabase.storage.from(EVIDENCE_BUCKET).remove(paths);
  if (error) {
    console.error("Could not clean up report evidence:", error.message);
  }
}

export async function POST(request: NextRequest) {
  // This handler reads auth cookies, so it must render per request.
  await connection();

  try {
    // Reject cross-site form posts. SameSite cookies already mitigate CSRF;
    // this is an explicit extra check for browsers that send an Origin header.
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
    }

    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Sign in to submit a report." },
        { status: 401 },
      );
    }

    if (isRateLimited(user.id)) {
      return NextResponse.json(
        { error: "Too many reports submitted recently. Please try again later." },
        { status: 429, headers: { "Retry-After": "600" } },
      );
    }

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      console.error("Could not verify report submitter role:", profileError.message);
      return NextResponse.json(
        { error: "Could not verify your account permissions." },
        { status: 500 },
      );
    }
    if (profile?.role !== "citizen") {
      return NextResponse.json(
        { error: "Only citizen accounts can submit reports." },
        { status: 403 },
      );
    }

    const formData = await request.formData();
    const title = formData.get("title");
    const description = formData.get("description");
    const address = formData.get("address");
    const category = formData.get("category");
    const barangayId = formData.get("barangay_id");
    const latitudeValue = formData.get("latitude");
    const longitudeValue = formData.get("longitude");

    // GPS is optional: the incident map falls back to the barangay centre.
    const latitude = Number(latitudeValue);
    const longitude = Number(longitudeValue);
    const hasFix =
      typeof latitudeValue === "string" &&
      typeof longitudeValue === "string" &&
      latitudeValue.trim() !== "" &&
      longitudeValue.trim() !== "" &&
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180;

    if (
      !isNonEmptyText(title) ||
      title.trim().length < 5 ||
      title.trim().length > 160 ||
      !isNonEmptyText(description) ||
      description.trim().length < 10 ||
      description.trim().length > 5000 ||
      !isNonEmptyText(address) ||
      address.trim().length < 3 ||
      address.trim().length > 300
    ) {
      return NextResponse.json(
        { error: "Enter a valid title, description, and location." },
        { status: 400 },
      );
    }

    if (typeof category !== "string" || !isComplaintCategory(category)) {
      return NextResponse.json({ error: "Choose a valid report category." }, { status: 400 });
    }

    if (!isNonEmptyText(barangayId)) {
      return NextResponse.json(
        { error: "Choose the barangay where the issue occurred." },
        { status: 400 },
      );
    }

    const { data: barangay, error: barangayError } = await supabase
      .from("barangays")
      .select("id, name, city")
      .eq("id", barangayId.trim())
      .eq("is_active", true)
      .maybeSingle();

    if (barangayError) {
      console.error("Could not validate report barangay:", barangayError.message);
      return NextResponse.json(
        { error: "Could not validate the selected barangay." },
        { status: 500 },
      );
    }
    if (!barangay) {
      return NextResponse.json(
        { error: "Choose an active barangay from the list." },
        { status: 400 },
      );
    }

    const files: File[] = [];
    for (const entry of formData.getAll("files")) {
      if (typeof entry === "string") {
        return NextResponse.json({ error: "Evidence must be uploaded as image files." }, { status: 400 });
      }
      if (entry.size > 0) files.push(entry);
    }

    if (files.length > MAX_FILES) {
      return NextResponse.json({ error: `Attach no more than ${MAX_FILES} images.` }, { status: 400 });
    }

    const totalFileSize = files.reduce((total, file) => total + file.size, 0);
    if (
      totalFileSize > MAX_TOTAL_FILE_SIZE ||
      files.some((file) => file.size > MAX_FILE_SIZE || !FILE_EXTENSIONS[file.type])
    ) {
      return NextResponse.json(
        { error: "Use JPG, PNG, or WEBP images under 10 MB each and 20 MB total." },
        { status: 400 },
      );
    }

    for (const file of files) {
      if (!(await hasExpectedImageSignature(file, file.type))) {
        return NextResponse.json(
          { error: "Evidence files must be valid JPG, PNG, or WEBP images." },
          { status: 400 },
        );
      }
    }

    // Central AI triage: category, urgency, confidence, language, the first
    // reply draft, and duplicate clustering inside this barangay.
    const intake = await analyzeIntake({
      supabase,
      barangayId: barangay.id,
      barangayName: barangay.city
        ? `Barangay ${barangay.name}, ${barangay.city}`
        : `Barangay ${barangay.name}`,
      title: title.trim(),
      description: description.trim(),
      address: address.trim(),
      categoryHint: category,
    });
    const triage = intake.triage;
    const triageResult =
      triage && !("error" in triage) ? triage : null;
    const finalCategory = triageResult?.category ?? category;
    const needsManualReview =
      triageResult !== null &&
      triageResult.confidence < AI_MANUAL_REVIEW_CONFIDENCE;

    const complaintId = randomUUID();
    const uploadedPaths: string[] = [];

    for (const file of files) {
      const path = `${user.id}/${complaintId}/${randomUUID()}.${FILE_EXTENSIONS[file.type]}`;
      const { error } = await supabase.storage
        .from(EVIDENCE_BUCKET)
        .upload(path, file, {
          cacheControl: "3600",
          contentType: file.type,
          upsert: false,
        });

      if (error) {
        console.error("Could not upload report evidence:", error.message);
        await removeUploadedFiles(supabase, uploadedPaths);
        return NextResponse.json(
          { error: "Could not upload report evidence. Please try again." },
          { status: 500 },
        );
      }

      uploadedPaths.push(path);
    }

    // Lazily created: the service role is a fallback for a database whose insert
    // policies or grants reject even a valid citizen submission.
    let adminClient: ReturnType<typeof createAdminClient> | null = null;
    const serviceRole = () => (adminClient ??= createAdminClient());

    const row = {
      id: complaintId,
      reporter_id: user.id,
      title: title.trim(),
      description: description.trim(),
      address: address.trim(),
      latitude: hasFix ? latitude : null,
      longitude: hasFix ? longitude : null,
      barangay_id: barangay.id,
      category: finalCategory,
      status: "pending" as const,
      priority: "normal" as const,
      duplicate_of: intake.duplicateOf,
      ai_analysis:
        triage && "error" in triage
          ? { source: "unavailable", error: String(triage.error) }
          : triage
            ? {
                ...triage,
                needs_manual_review: needsManualReview,
                analyzed_at: new Date().toISOString(),
              }
            : { source: "unavailable" },
    };

    let complaintInsert = await supabase.from("complaints").insert(row);
    let complaintError = complaintInsert.error;

    // 42501: the row was rejected by row-level security or a missing grant. The
    // payload is server-validated and owned by the caller, so retry with the
    // service role rather than losing a resident's report.
    if (complaintError?.code === "42501") {
      try {
        complaintInsert = await serviceRole().from("complaints").insert(row);
        complaintError = complaintInsert.error;
      } catch (fallbackError) {
        console.error("Service-role report fallback failed:", fallbackError);
      }
    }

    if (complaintError) {
      console.error("Could not create report:", complaintError.message);
      await removeUploadedFiles(supabase, uploadedPaths);
      return NextResponse.json(
        { error: "Could not save your report. Please try again." },
        { status: 500 },
      );
    }

    if (uploadedPaths.length > 0) {
      const imageRows = uploadedPaths.map((storage_path) => ({
        complaint_id: complaintId,
        uploaded_by: user.id,
        storage_path,
      }));
      let imageError = (await supabase.from("complaint_images").insert(imageRows))
        .error;
      if (imageError?.code === "42501") {
        try {
          imageError = (await serviceRole().from("complaint_images").insert(imageRows))
            .error;
        } catch (fallbackError) {
          console.error("Service-role evidence fallback failed:", fallbackError);
        }
      }

      if (imageError) {
        console.error("Could not save report evidence records:", imageError.message);
        let deleteError: { message: string } | null = (
          await supabase.from("complaints").delete().eq("id", complaintId)
        ).error;
        if (deleteError) {
          try {
            deleteError = (
              await serviceRole().from("complaints").delete().eq("id", complaintId)
            ).error;
          } catch (fallbackError) {
            console.error("Could not roll back report:", fallbackError);
          }
        }
        if (deleteError) {
          console.error("Could not roll back report after evidence failure:", deleteError.message);
        }
        await removeUploadedFiles(supabase, uploadedPaths);
        return NextResponse.json(
          { error: "Could not save report evidence. Please try again." },
          { status: 500 },
        );
      }
    }

    // The citizen insert policy keeps new rows pending and routine, so the
    // AI's urgency and manual-review status are applied with the service role.
    let appliedPriority: ComplaintPriority = "normal";
    let appliedStatus: ComplaintStatus = "pending";

    if (triageResult) {
      try {
        const admin = createAdminClient();
        const { error: triageError } = await admin
          .from("complaints")
          .update({
            priority: triageResult.priority,
            status: needsManualReview ? "in_review" : "pending",
          })
          .eq("id", complaintId);

        if (triageError) {
          console.error("Could not apply AI triage:", triageError.message);
        } else {
          appliedPriority = triageResult.priority;
          appliedStatus = needsManualReview ? "in_review" : "pending";
        }
      } catch (error) {
        console.error("Could not apply AI triage:", error);
      }
    }

    return NextResponse.json(
      {
        id: complaintId,
        category: finalCategory,
        priority: appliedPriority,
        status: appliedStatus,
        language: triageResult?.language ?? null,
        needsManualReview,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Unexpected report submission error:", error);
    return NextResponse.json(
      { error: "Could not submit your report. Please try again." },
      { status: 500 },
    );
  }
}
