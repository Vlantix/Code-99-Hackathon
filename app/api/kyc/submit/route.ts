import { randomUUID } from "node:crypto";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const BUCKET = "identity-verification";
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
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

function validImage(file: File) {
  return (
    (file.type === "image/jpeg" || file.type === "image/png") &&
    file.size > 0 &&
    file.size <= MAX_IMAGE_SIZE
  );
}

function validSignature(bytes: Uint8Array) {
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

function phoneIsValid(phone: string) {
  return /^\+?63\d{10}$|^09\d{9}$/.test(phone.replace(/[\s()-]/g, ""));
}

function dateIsValid(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value &&
    value < new Date().toISOString().slice(0, 10)
  );
}

export async function POST(request: NextRequest) {
  await connection();

  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();
  if (authError || !user) {
    return NextResponse.json({ error: "Please sign in to continue." }, { status: 401 });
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
    return NextResponse.json({ error: "Invalid form submission." }, { status: 400 });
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
    !phoneIsValid(phoneNumber) ||
    typeof dateOfBirth !== "string" ||
    !dateIsValid(dateOfBirth) ||
    (documentType === "other-government-id" &&
      (typeof otherDocumentType !== "string" ||
        otherDocumentType.trim().length < 2 ||
        otherDocumentType.trim().length > 80)) ||
    !(idImage instanceof File) ||
    !(selfie instanceof File) ||
    formData.get("consent") !== "true"
  ) {
    return NextResponse.json(
      { error: "Provide valid identity details, ID and selfie images, and consent." },
      { status: 400 },
    );
  }

  if (!validImage(idImage) || !validImage(selfie)) {
    return NextResponse.json(
      { error: "Both images must be JPEG or PNG files no larger than 5 MB." },
      { status: 400 },
    );
  }

  const [idBytes, selfieBytes] = await Promise.all([
    idImage.arrayBuffer(),
    selfie.arrayBuffer(),
  ]);
  if (!validSignature(new Uint8Array(idBytes)) || !validSignature(new Uint8Array(selfieBytes))) {
    return NextResponse.json(
      { error: "The uploaded files are not valid JPEG or PNG images." },
      { status: 400 },
    );
  }

  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("identity_verifications")
    .select("status, id_storage_path, selfie_storage_path")
    .eq("user_id", user.id)
    .maybeSingle();
  if (existingError) {
    console.error("Could not check existing identity submission:", existingError.message);
    return NextResponse.json(
      { error: "Identity verification is not configured yet." },
      { status: 503 },
    );
  }
  if (existing?.status === "verified") {
    return NextResponse.json(
      { error: "Your identity has already been verified." },
      { status: 409 },
    );
  }
  if (
    ["pending_admin_review", "face_match_passed", "face_match_failed"].includes(
      existing?.status ?? "",
    )
  ) {
    return NextResponse.json(
      { error: "Your identity submission is waiting for an administrator." },
      { status: 409 },
    );
  }

  const submissionId = randomUUID();
  const extension = idImage.type === "image/png" ? "png" : "jpg";
  const idPath = `${user.id}/${submissionId}/id.${extension}`;
  const selfiePath = `${user.id}/${submissionId}/selfie.${extension}`;
  const storage = admin.storage.from(BUCKET);
  const { error: idUploadError } = await storage.upload(idPath, idImage, {
    contentType: idImage.type,
    upsert: false,
  });
  if (idUploadError) {
    console.error("Could not store identity ID image:", idUploadError.message);
    return NextResponse.json({ error: "Could not securely store your ID photo." }, { status: 500 });
  }

  const { error: selfieUploadError } = await storage.upload(selfiePath, selfie, {
    contentType: selfie.type,
    upsert: false,
  });
  if (selfieUploadError) {
    await storage.remove([idPath]);
    console.error("Could not store identity selfie:", selfieUploadError.message);
    return NextResponse.json({ error: "Could not securely store your selfie." }, { status: 500 });
  }

  const savedAt = new Date().toISOString();
  const selectedDocumentType =
    documentType === "other-government-id" && typeof otherDocumentType === "string"
      ? otherDocumentType.trim()
      : documentType;
  const { error: saveError } = await admin
    .from("identity_verifications")
    .upsert(
      {
        user_id: user.id,
        legal_name: legalName.trim(),
        phone_number: phoneNumber.replace(/[\s()-]/g, ""),
        date_of_birth: dateOfBirth,
        document_type: selectedDocumentType,
        status: "pending_admin_review",
        consented_at: savedAt,
        face_checked_at: null,
        similarity: null,
        id_storage_path: idPath,
        selfie_storage_path: selfiePath,
        reviewed_at: null,
        reviewed_by: null,
        updated_at: savedAt,
      },
      { onConflict: "user_id" },
    );

  if (saveError) {
    await storage.remove([idPath, selfiePath]);
    console.error("Could not save identity submission:", saveError.message);
    return NextResponse.json(
      { error: "We could not submit your identity details. Please try again." },
      { status: 500 },
    );
  }

  if (existing?.id_storage_path || existing?.selfie_storage_path) {
    await storage.remove(
      [existing.id_storage_path, existing.selfie_storage_path].filter(
        (path): path is string => Boolean(path),
      ),
    );
  }

  return NextResponse.json(
    { status: "pending_admin_review" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
