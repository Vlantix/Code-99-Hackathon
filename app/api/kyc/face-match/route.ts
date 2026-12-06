import {
  CompareFacesCommand,
  DetectFacesCommand,
  RekognitionClient,
} from "@aws-sdk/client-rekognition";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MATCH_THRESHOLD = 90;
const DOCUMENT_TYPES = new Set([
  "philippine-national-id",
  "passport",
  "drivers-license",
  "umid",
  "sss-id",
  "philhealth-id",
  "postal-id",
  "prc-id",
  "voters-id",
  "gsis-id",
  "senior-citizen-id",
  "pwd-id",
  "other-government-id",
]);

function isSupportedImage(file: File) {
  return (
    (file.type === "image/jpeg" || file.type === "image/png") &&
    file.size > 0 &&
    file.size <= MAX_IMAGE_SIZE
  );
}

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

/**
 * Compare the portrait on a Philippine ID with a selfie.
 *
 * Images are sent to Amazon Rekognition and are never written to storage.
 * Only the applicant's details and face-match outcome are stored; a face match
 * does not establish that an ID is authentic or that the person is live.
 */
export async function POST(request: NextRequest) {
  // This handler reads auth cookies, so it must render per request.
  await connection();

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
        { error: "Please sign in to continue." },
        { status: 401 },
      );
    }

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

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: "Invalid form submission." },
        { status: 400 },
      );
    }

    const documentType = formData.get("documentType");
    const otherDocumentType = formData.get("otherDocumentType");
    const legalName = formData.get("legalName");
    const phoneNumber = formData.get("phoneNumber");
    const dateOfBirth = formData.get("dateOfBirth");
    const idImage = formData.get("idImage");
    const selfie = formData.get("selfie");
    if (
      typeof documentType !== "string" ||
      !DOCUMENT_TYPES.has(documentType) ||
      typeof legalName !== "string" ||
      legalName.trim().length < 2 ||
      legalName.trim().length > 120 ||
      typeof phoneNumber !== "string" ||
      typeof dateOfBirth !== "string" ||
      (documentType === "other-government-id" &&
        (typeof otherDocumentType !== "string" ||
          otherDocumentType.trim().length < 2 ||
          otherDocumentType.trim().length > 80)) ||
      !(idImage instanceof File) ||
      !(selfie instanceof File) ||
      formData.get("consent") !== "true"
    ) {
      return NextResponse.json(
        { error: "Provide a supported ID, a selfie, and consent to processing." },
        { status: 400 },
      );
    }

    const normalizedPhone = phoneNumber.replace(/[\s()-]/g, "");
    if (!/^\+?63\d{10}$|^09\d{9}$/.test(normalizedPhone)) {
      return NextResponse.json(
        { error: "Enter a valid Philippine mobile number." },
        { status: 400 },
      );
    }
    const birthDate = new Date(`${dateOfBirth}T00:00:00.000Z`);
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) ||
      Number.isNaN(birthDate.getTime()) ||
      birthDate.toISOString().slice(0, 10) !== dateOfBirth ||
      dateOfBirth >= new Date().toISOString().slice(0, 10)
    ) {
      return NextResponse.json(
        { error: "Enter a valid date of birth in the past." },
        { status: 400 },
      );
    }

    if (!isSupportedImage(idImage) || !isSupportedImage(selfie)) {
      return NextResponse.json(
        { error: "Both images must be JPEG or PNG files no larger than 5 MB." },
        { status: 400 },
      );
    }

    const admin = createAdminClient();
    const { data: previousCheck, error: lookupError } = await admin
      .from("identity_verifications")
      .select("face_checked_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (lookupError) {
      console.error("Could not check identity verification cooldown:", lookupError.message);
      return NextResponse.json(
        { error: "Identity verification is not configured yet." },
        { status: 503 },
      );
    }
    if (
      previousCheck &&
      Date.now() - new Date(previousCheck.face_checked_at).getTime() < 20_000
    ) {
      return NextResponse.json(
        { error: "Please wait a few seconds before trying another face check." },
        { status: 429 },
      );
    }

    const idBytes = new Uint8Array(await idImage.arrayBuffer());
    const selfieBytes = new Uint8Array(await selfie.arrayBuffer());
    if (
      !hasValidImageSignature(idBytes) ||
      !hasValidImageSignature(selfieBytes)
    ) {
      return NextResponse.json(
        { error: "The uploaded files are not valid JPEG or PNG images." },
        { status: 400 },
      );
    }

    const rekognition = new RekognitionClient({
      region: process.env.AWS_REGION,
    });
    const [idFaces, selfieFaces] = await Promise.all([
      rekognition.send(
        new DetectFacesCommand({
          Image: { Bytes: idBytes },
          Attributes: ["DEFAULT"],
        }),
      ),
      rekognition.send(
        new DetectFacesCommand({
          Image: { Bytes: selfieBytes },
          Attributes: ["DEFAULT"],
        }),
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
    const selectedDocumentType =
      documentType === "other-government-id" &&
      typeof otherDocumentType === "string"
        ? otherDocumentType.trim()
        : documentType;

    // Persist only the applicant's submitted details and the comparison
    // outcome. The ID and selfie bytes are never written to Supabase storage.
    const { error: saveError } = await admin
      .from("identity_verifications")
      .upsert(
        {
          user_id: user.id,
          legal_name: legalName.trim(),
          phone_number: normalizedPhone,
          date_of_birth: dateOfBirth,
          document_type: selectedDocumentType,
          status: faceMatch ? "face_match_passed" : "face_match_failed",
          consented_at: new Date().toISOString(),
          face_checked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      );

    if (saveError) {
      console.error("Could not save identity check status:", saveError.message);
      return NextResponse.json(
        { error: "We could not save your result. Please try again." },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        faceMatch,
        similarity,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (cause) {
    console.error("KYC face comparison failed", {
      cause: cause instanceof Error ? cause.name : "UnknownError",
    });
    return NextResponse.json(
      { error: "Face comparison failed. Please try again later." },
      { status: 502 },
    );
  }
}
