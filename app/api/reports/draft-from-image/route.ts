import { Type } from "@google/genai";
import { connection, NextResponse, type NextRequest } from "next/server";
import { isSameOriginRequest } from "@/lib/api/origin";
import { getGeminiClient, geminiModel } from "@/lib/ai/gemini";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_PER_WINDOW = 8;
const requestsByUser = new Map<string, { count: number; resetAt: number }>();

function isAllowedImage(bytes: Uint8Array, mimeType: string) {
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47 &&
      bytes[4] === 0x0d &&
      bytes[5] === 0x0a &&
      bytes[6] === 0x1a &&
      bytes[7] === 0x0a
    );
  }
  return (
    mimeType === "image/webp" &&
    String.fromCharCode(...bytes.subarray(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP"
  );
}

function isRateLimited(userId: string) {
  const now = Date.now();
  const entry = requestsByUser.get(userId);
  if (!entry || entry.resetAt <= now) {
    requestsByUser.set(userId, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }
  entry.count += 1;
  return entry.count > RATE_LIMIT_PER_WINDOW;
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
    return NextResponse.json({ error: "Sign in to analyze a report photo." }, { status: 401 });
  }

  if (isRateLimited(user.id)) {
    return NextResponse.json(
      { error: "You’ve requested several photo drafts. Wait a minute and try again." },
      { status: 429 },
    );
  }

  const ai = getGeminiClient();
  if (!ai) {
    return NextResponse.json(
      { error: "AI photo drafts are not configured yet. You can still write the report yourself." },
      { status: 503 },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Choose a photo to analyze." }, { status: 400 });
  }

  const image = formData.get("image");
  if (!(image instanceof File) || image.size === 0) {
    return NextResponse.json({ error: "Choose a photo to analyze." }, { status: 400 });
  }
  if (
    image.size > MAX_IMAGE_SIZE ||
    !["image/jpeg", "image/png", "image/webp"].includes(image.type)
  ) {
    return NextResponse.json(
      { error: "Use a JPG, PNG, or WEBP photo smaller than 5 MB." },
      { status: 400 },
    );
  }

  const bytes = new Uint8Array(await image.arrayBuffer());
  if (!isAllowedImage(bytes, image.type)) {
    return NextResponse.json({ error: "That file is not a valid photo." }, { status: 400 });
  }

  try {
    const response = await ai.models.generateContent({
      model: geminiModel(),
      contents: [
        {
          inlineData: {
            mimeType: image.type,
            data: Buffer.from(bytes).toString("base64"),
          },
        },
        {
          text: "Draft a community infrastructure or neighborhood issue report from this photo. Only describe details that are visible. Do not invent a cause, duration, injury, exact address, or people affected. Write a short, specific title and a helpful 2–3 sentence description that asks the resident to verify details the photo cannot show. Return English. The resident will be able to edit the draft.",
        },
      ],
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
          },
          required: ["title", "description"],
          propertyOrdering: ["title", "description"],
        },
        temperature: 0.2,
      },
    });

    const text = response.text?.trim();
    if (!text) throw new Error("The AI returned an empty photo draft.");
    const draft = JSON.parse(text) as { title?: unknown; description?: unknown };
    const title = typeof draft.title === "string" ? draft.title.trim() : "";
    const description =
      typeof draft.description === "string" ? draft.description.trim() : "";
    if (!title || !description) throw new Error("The AI returned an incomplete photo draft.");

    return NextResponse.json({
      title: title.slice(0, 120),
      description: description.slice(0, 1200),
    });
  } catch (error) {
    console.error(
      "Report photo analysis failed:",
      error instanceof Error ? error.message : error,
    );
    return NextResponse.json(
      { error: "Could not analyze that photo right now. You can still write the report yourself." },
      { status: 502 },
    );
  }
}
