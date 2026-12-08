import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "identity-verification";

export async function GET(request: NextRequest) {
  await connection();
  const authorized = await requireAdmin(request);
  if (authorized.error) return authorized.error;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Identity review is not configured yet." },
      { status: 503 },
    );
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("identity_verifications")
      .select(
        "user_id, legal_name, phone_number, date_of_birth, document_type, status, consented_at, face_checked_at, similarity, updated_at, id_storage_path, selfie_storage_path",
      )
      .in("status", ["pending_admin_review", "face_match_passed", "face_match_failed"])
      .order("updated_at", { ascending: true })
      .limit(100);

    if (error) {
      console.error("Could not load identity review queue:", error.message);
      return NextResponse.json({ error: "Could not load identity submissions." }, { status: 500 });
    }

    const storage = admin.storage.from(BUCKET);
    const submissions = await Promise.all(
      (data ?? []).map(async (submission) => {
        const [idImage, selfie] = await Promise.all([
          submission.id_storage_path
            ? storage.createSignedUrl(submission.id_storage_path, 300)
            : Promise.resolve({ data: null, error: null }),
          submission.selfie_storage_path
            ? storage.createSignedUrl(submission.selfie_storage_path, 300)
            : Promise.resolve({ data: null, error: null }),
        ]);

        return {
          userId: submission.user_id,
          legalName: submission.legal_name,
          phoneNumber: submission.phone_number,
          dateOfBirth: submission.date_of_birth,
          documentType: submission.document_type,
          status: submission.status,
          consentedAt: submission.consented_at,
          faceCheckedAt: submission.face_checked_at,
          similarity: submission.similarity,
          updatedAt: submission.updated_at,
          idImageUrl: idImage.data?.signedUrl ?? null,
          selfieUrl: selfie.data?.signedUrl ?? null,
        };
      }),
    );

    return NextResponse.json(
      { submissions },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("Unexpected identity review queue error:", error);
    return NextResponse.json({ error: "Could not load identity submissions." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  await connection();
  const authorized = await requireAdmin(request);
  if (authorized.error) return authorized.error;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Identity review is not configured yet." },
      { status: 503 },
    );
  }

  let body: { userId?: unknown; decision?: unknown };
  try {
    body = (await request.json()) as { userId?: unknown; decision?: unknown };
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (
    typeof body.userId !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(body.userId) ||
    !["verified", "rejected", "needs_resubmission"].includes(String(body.decision))
  ) {
    return NextResponse.json({ error: "Invalid review decision." }, { status: 400 });
  }
  const decision = body.decision as "verified" | "rejected" | "needs_resubmission";

  try {
    const admin = createAdminClient();
    const { data: submission, error: lookupError } = await admin
      .from("identity_verifications")
      .select("status, id_storage_path, selfie_storage_path")
      .eq("user_id", body.userId)
      .maybeSingle();
    if (lookupError || !submission) {
      return NextResponse.json({ error: "Identity submission not found." }, { status: 404 });
    }
    if (!["face_match_passed", "face_match_failed"].includes(submission.status)) {
      return NextResponse.json(
        { error: "Run the face comparison before making a decision." },
        { status: 409 },
      );
    }
    if (decision === "verified" && submission.status !== "face_match_passed") {
      return NextResponse.json(
        { error: "A face match must pass before this identity can be approved." },
        { status: 409 },
      );
    }

    const paths = [submission.id_storage_path, submission.selfie_storage_path].filter(
      (path): path is string => Boolean(path),
    );
    if (paths.length > 0) {
      const { error: removalError } = await admin.storage.from(BUCKET).remove(paths);
      if (removalError) {
        console.error("Could not delete reviewed identity images:", removalError.message);
        return NextResponse.json(
          { error: "Could not securely remove the submitted images. Please retry." },
          { status: 500 },
        );
      }
    }

    const decidedAt = new Date().toISOString();
    const { error: updateError } = await admin
      .from("identity_verifications")
      .update({
        status: decision,
        reviewed_at: decidedAt,
        reviewed_by: authorized.userId,
        id_storage_path: null,
        selfie_storage_path: null,
        updated_at: decidedAt,
      })
      .eq("user_id", body.userId)
      .in("status", ["face_match_passed", "face_match_failed"]);

    if (updateError) {
      console.error("Could not save identity review decision:", updateError.message);
      return NextResponse.json({ error: "Could not save the review decision." }, { status: 500 });
    }

    return NextResponse.json({ status: decision });
  } catch (error) {
    console.error("Unexpected identity decision error:", error);
    return NextResponse.json({ error: "Could not save the review decision." }, { status: 500 });
  }
}
