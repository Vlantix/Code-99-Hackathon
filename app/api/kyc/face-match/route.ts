import {
  CompareFacesCommand,
  DetectFacesCommand,
  RekognitionClient,
} from "@aws-sdk/client-rekognition";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { createClient } from "@/lib/supabase/server";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const MATCH_THRESHOLD = 90;
const DOCUMENT_TYPES = new Set(["philippine-national-id", "drivers-license"]);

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
 * Images are sent to Amazon Rekognition and are never written to storage, and
 * the similarity is not persisted: the result is only a signal for a human
 * reviewer, never an approval.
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
    const idImage = formData.get("idImage");
    const selfie = formData.get("selfie");
    if (
      typeof documentType !== "string" ||
      !DOCUMENT_TYPES.has(documentType) ||
      !(idImage instanceof File) ||
      !(selfie instanceof File) ||
      formData.get("consent") !== "true"
    ) {
      return NextResponse.json(
        { error: "Provide a supported ID, a selfie, and consent to processing." },
        { status: 400 },
      );
    }

    if (!isSupportedImage(idImage) || !isSupportedImage(selfie)) {
      return NextResponse.json(
        { error: "Both images must be JPEG or PNG files no larger than 5 MB." },
        { status: 400 },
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

    return NextResponse.json(
      {
        faceMatch: similarity >= MATCH_THRESHOLD,
        similarity,
        needsManualReview: true,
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
