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
  );

  const text = response.text?.trim();
  if (!text) throw new Error("Gemini returned an empty response.");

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
    ai.models.embedContent({
      model: geminiEmbeddingModel(),
      contents: texts,
      config: { outputDimensionality: EMBEDDING_DIMENSIONS },
    }),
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
