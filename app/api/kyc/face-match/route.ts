import {
  CompareFacesCommand,
  DetectFacesCommand,
  RekognitionClient,
} from "@aws-sdk/client-rekognition";
import { connection, NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api/admin";
import { createAdminClient } from "@/lib/supabase/admin";

const BUCKET = "identity-verification";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MATCH_THRESHOLD = 90;

function hasValidImageSignature(bytes: Uint8Array) {
  const jpeg =
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff;
  const png =
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a;
  return jpeg || png;
}

export async function POST(request: NextRequest) {
  await connection();
  const authorized = await requireAdmin(request);
  if (authorized.error) return authorized.error;

  if (!process.env.AWS_REGION) {
    return NextResponse.json(
      { error: "Identity verification is not configured yet." },
      { status: 503 },
    );
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Identity verification is not configured yet." },
      { status: 503 },
    );
  }

  let userId: unknown;
  try {
    const body = (await request.json()) as { userId?: unknown };
    userId = body.userId;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof userId !== "string" || !/^[0-9a-f-]{36}$/i.test(userId)) {
    return NextResponse.json({ error: "Invalid identity submission." }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: submission, error: lookupError } = await admin
    .from("identity_verifications")
    .select("status, id_storage_path, selfie_storage_path")
    .eq("user_id", userId)
    .maybeSingle();

  if (lookupError || !submission) {
    console.error("Could not load identity submission:", lookupError?.message);
    return NextResponse.json({ error: "Identity submission not found." }, { status: 404 });
  }
  if (
    submission.status !== "pending_admin_review" ||
    !submission.id_storage_path ||
    !submission.selfie_storage_path
  ) {
    return NextResponse.json(
      { error: "This submission is not waiting for a face check." },
      { status: 409 },
    );
  }

  const storage = admin.storage.from(BUCKET);
  const [idResult, selfieResult] = await Promise.all([
    storage.download(submission.id_storage_path),
    storage.download(submission.selfie_storage_path),
  ]);
  if (idResult.error || selfieResult.error || !idResult.data || !selfieResult.data) {
    console.error(
      "Could not download private KYC images:",
      idResult.error?.message ?? selfieResult.error?.message,
    );
    return NextResponse.json({ error: "Could not load the submitted images." }, { status: 500 });
  }

  if (
    idResult.data.size === 0 ||
    selfieResult.data.size === 0 ||
    idResult.data.size > MAX_IMAGE_SIZE ||
    selfieResult.data.size > MAX_IMAGE_SIZE
  ) {
    return NextResponse.json(
      { error: "The stored images are empty or exceed the allowed size." },
      { status: 422 },
    );
  }

  const [idBuffer, selfieBuffer] = await Promise.all([
    idResult.data.arrayBuffer(),
    selfieResult.data.arrayBuffer(),
  ]);
  const idBytes = new Uint8Array(idBuffer);
  const selfieBytes = new Uint8Array(selfieBuffer);
  if (!hasValidImageSignature(idBytes) || !hasValidImageSignature(selfieBytes)) {
    return NextResponse.json(
      { error: "The stored files are not valid JPEG or PNG images." },
      { status: 422 },
    );
  }

  try {
    const rekognition = new RekognitionClient({ region: process.env.AWS_REGION });
    const [idFaces, selfieFaces] = await Promise.all([
      rekognition.send(
        new DetectFacesCommand({ Image: { Bytes: idBytes }, Attributes: ["DEFAULT"] }),
      ),
      rekognition.send(
        new DetectFacesCommand({ Image: { Bytes: selfieBytes }, Attributes: ["DEFAULT"] }),
      ),
    ]);

    if (idFaces.FaceDetails?.length !== 1 || selfieFaces.FaceDetails?.length !== 1) {
      return NextResponse.json(
        { error: "Each image must contain exactly one detectable face." },
        { status: 422 },
      );
    }

    const comparison = await rekognition.send(
      new CompareFacesCommand({
        SourceImage: { Bytes: idBytes },
        TargetImage: { Bytes: selfieBytes },
        SimilarityThreshold: MATCH_THRESHOLD,
        QualityFilter: "AUTO",
      }),
    );
    const similarity = comparison.FaceMatches?.[0]?.Similarity ?? 0;
    const faceMatch = similarity >= MATCH_THRESHOLD;
    const checkedAt = new Date().toISOString();
    const { error: saveError } = await admin
      .from("identity_verifications")
      .update({
        status: faceMatch ? "face_match_passed" : "face_match_failed",
        similarity,
        face_checked_at: checkedAt,
        updated_at: checkedAt,
      })
      .eq("user_id", userId)
      .eq("status", "pending_admin_review");

    if (saveError) {
      console.error("Could not save admin face check:", saveError.message);
      return NextResponse.json({ error: "Could not save the face check result." }, { status: 500 });
    }

    return NextResponse.json(
      { faceMatch, similarity },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    console.error("Admin KYC face comparison failed", {
      cause: cause instanceof Error ? cause.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Face comparison failed. Please try again later." },
      { status: 502 },
    );
  }
}
