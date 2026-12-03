import { GoogleGenAI, type GenerateContentConfig } from "@google/genai";

// Flash-lite answers a triage call in ~1.5 s; the full Flash models can take
// 40 s or more under load, which is far too slow for report intake.
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const DEFAULT_EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 768;
const REQUEST_TIMEOUT_MS = 20_000;

let client: GoogleGenAI | null = null;

/** Server-only key lookup. GEMINI_API_KEY is preferred; GOOGLE_API_KEY works too. */
export function getGeminiApiKey(): string | null {
  const key =
    process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
  return key && key.length > 0 ? key : null;
}

export function isGeminiConfigured(): boolean {
  return getGeminiApiKey() !== null;
}

export function geminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

export function geminiEmbeddingModel(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || DEFAULT_EMBEDDING_MODEL;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  if (!client) client = new GoogleGenAI({ apiKey });
  return client;
}

function isTransientGeminiError(error: unknown): boolean {
  const e = error as { code?: unknown; status?: unknown; message?: unknown };
  if (typeof e?.code === "number" && [429, 500, 502, 503, 504].includes(e.code)) {
    return true;
  }
  const status = typeof e?.status === "string" ? e.status.toUpperCase() : "";
  if (
    ["RESOURCE_EXHAUSTED", "UNAVAILABLE", "INTERNAL", "DEADLINE_EXCEEDED", "ABORTED"].includes(
      status,
    )
  ) {
    return true;
  }
  const message = typeof e?.message === "string" ? e.message.toLowerCase() : "";
  return /high demand|temporarily|try again later|overloaded|rate limit|quota exceeded|service unavailable/.test(
    message,
  );
}

async function retryOnTransient<T>(
  fn: () => Promise<T>,
  label: string,
): Promise<T> {
  const maxAttempts = 3;
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt === maxAttempts || !isTransientGeminiError(error)) {
        throw error;
      }
      const delay = 600 * 2 ** (attempt - 1);
      console.warn(
        `${label}: transient Gemini error (attempt ${attempt}/${maxAttempts}), retrying in ${delay}ms.`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
  throw lastError;
}

function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${REQUEST_TIMEOUT_MS} ms`)),
      REQUEST_TIMEOUT_MS,
    );

    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

/**
 * Ask Gemini for a JSON document that matches the supplied OpenAPI schema.
 * Returns null when no key is configured so callers can degrade gracefully.
 */
export async function generateStructured<T>(options: {
  systemInstruction: string;
  prompt: string;
  schema: unknown;
  temperature?: number;
}): Promise<T | null> {
  const ai = getGeminiClient();
  if (!ai) return null;

  const response = await withTimeout(
    retryOnTransient(
      () =>
        ai.models.generateContent({
          model: geminiModel(),
          contents: options.prompt,
          config: {
            systemInstruction: options.systemInstruction,
            responseMimeType: "application/json",
            responseSchema:
              options.schema as GenerateContentConfig["responseSchema"],
            temperature: options.temperature ?? 0.2,
          },
        }),
      "Gemini request",
    ),
    "Gemini request",
  );

  const text = response.text?.trim();
  if (!text) {
    const blockReason =
      response.promptFeedback?.blockReason ??
      response.promptFeedback?.blockReasonMessage;
    const finishReason = response.candidates?.[0]?.finishReason;
    const detail = [blockReason, finishReason]
      .filter(Boolean)
      .join("; ");
    throw new Error(
      detail
        ? `Gemini returned an empty response (${detail}).`
        : "Gemini returned an empty response.",
    );
  }

  const json = text
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  return JSON.parse(json) as T;
}

/** Embed one or more texts in a single request, preserving input order. */
export async function embedTexts(texts: string[]): Promise<number[][] | null> {
  const ai = getGeminiClient();
  if (!ai || texts.length === 0) return null;

  const response = await withTimeout(
    retryOnTransient(
      () =>
        ai.models.embedContent({
          model: geminiEmbeddingModel(),
          contents: texts,
          config: { outputDimensionality: EMBEDDING_DIMENSIONS },
        }),
      "Gemini embeddings",
    ),
    "Gemini embeddings",
  );

  const vectors = (response.embeddings ?? []).map(
    (embedding) => embedding.values ?? [],
  );

  if (vectors.length !== texts.length) {
    throw new Error(
      `Gemini returned ${vectors.length} embeddings for ${texts.length} inputs.`,
    );
  }

  return vectors;
}

/**
 * A lightweight location guesser that uses Gemini Flash to pick the barangay
 * closest to a user's point from a compact candidate list.
 *
 * This is intentionally small and cheap:
 *  - only one short structured call per detection,
 *  - only the nearby candidates are sent (not the full 42k list),
 *  - opt-in: returns null when no Gemini key is configured.
 *
 * It is meant to sit between the pure-distance check and the full PSGC
 * directory lookup in the detect endpoint, as a cheap "best guess" when
 * the nearest centroid is ambiguous (borderline, dense urban area).
 */
export type GeminiBarangayGuess = {
  /** The barangay id from the candidate list that Gemini chose. */
  barangayId: string;
  /** Short reason, e.g. "centro", "near boundary of X and Y", "district match". */
  reason: string;
};

export async function guessClosestBarangay(
  point: { latitude: number; longitude: number },
  candidates: Array<{
    id: string;
    name: string;
    city: string | null;
    latitude: number;
    longitude: number;
    areaKm2?: number | null;
  }>,
): Promise<GeminiBarangayGuess | null> {
  const ai = getGeminiClient();
  if (!ai || candidates.length === 0) return null;

  // Keep the candidate payload small: only nearby, recognizable candidates.
  const candidateLines = candidates
    .map(
      (c) =>
        `${c.name}${c.city ? `, ${c.city}` : ""} @ ${c.latitude.toFixed(5)}, ${c.longitude.toFixed(5)}${c.areaKm2 != null ? ` (area ${c.areaKm2.toFixed(2)} km²)` : ""}`,
    )
    .join("\n");

  const prompt = `You are a geographic reasoning assistant for Iloilo City, Philippines.

A resident is at latitude ${point.latitude.toFixed(6)}, longitude ${point.longitude.toFixed(6)}.

Here are the nearby barangays with their approximate centroids and areas:

${candidateLines}

Pick the SINGLE barangay that most likely contains this point. Use these rules:
- Prefer a barangay whose centroid is closest AND whose approximate area plausibly covers the point.
- Small urban barangays often have areas under 1 km²; treat their extent as roughly compact around the centroid.
- If the point is clearly inside a named district (e.g. Jaro, Molo, Arevalo, La Paz, Mandurriaga, City Proper), prefer a barangay that belongs to that district when one is close.
- If two are equally close and one is clearly in the same district as the point, choose that one.
- Never invent a barangay; choose exactly one from the list.

Return JSON only, with this exact shape: { "barangayId": "<id>", "reason": "<short reason, a few words>" }
The barangayId must be one of the ids in the list above.`;

  try {
    const result = await generateStructured<GeminiBarangayGuess>({
      systemInstruction:
        "You return only valid JSON with the exact keys barangayId and reason. No other text.",
      prompt,
      schema: {
        type: "object",
        properties: {
          barangayId: { type: "string" },
          reason: { type: "string" },
        },
        required: ["barangayId", "reason"],
        additionalProperties: false,
      },
      temperature: 0.1,
    });

    // Validate that the chosen id is actually in the candidate list.
    if (
      !result ||
      typeof result.barangayId !== "string" ||
      !candidates.some((c) => c.id === result.barangayId)
    ) {
      return null;
    }

    return result;
  } catch (error) {
    // Gemini is an enhancement, not a requirement; degrade silently.
    console.error("Gemini barangay guess failed:", error);
    return null;
  }
}
