import { Type } from "@google/genai";
import { createClient } from "@/lib/supabase/server";
import {
  AI_MANUAL_REVIEW_CONFIDENCE,
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  CATEGORY_LABELS,
  type DetectedLanguage,
} from "@/lib/report-labels";
import type {
  ComplaintCategory,
  ComplaintPriority,
  ComplaintStatus,
} from "@/lib/supabase/database.types";
import { embedTexts, generateStructured, geminiModel } from "@/lib/ai/gemini";
import { cosineSimilarity, maskPii } from "@/lib/ai/text";

type ServerSupabase = Awaited<ReturnType<typeof createClient>>;

const OPEN_STATUSES: ComplaintStatus[] = [
  "pending",
  "in_review",
  "assigned",
  "in_progress",
];

const LANGUAGES: DetectedLanguage[] = [
  "hiligaynon",
  "filipino",
  "english",
  "mixed",
];

const DEPARTMENTS = [
  "Infrastructure and Utilities",
  "Peace and Order",
  "Health and Sanitation",
  "Social Welfare",
  "Document Requests",
] as const;

export type TriageResult = {
  category: ComplaintCategory;
  priority: ComplaintPriority;
  department: string;
  confidence: number;
  language: DetectedLanguage;
  summary: string;
  reply: string;
  model: string;
  source: "gemini" | "fallback" | "simulation";
};

const TRIAGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    category: { type: Type.STRING, enum: COMPLAINT_CATEGORIES },
    priority: { type: Type.STRING, enum: COMPLAINT_PRIORITIES },
    department: { type: Type.STRING, enum: [...DEPARTMENTS] },
    confidence: { type: Type.NUMBER },
    language: {
      type: Type.STRING,
      enum: LANGUAGES,
      description:
        "Language of the resident's own words. English text that only mentions local place, barangay or app names is english, not hiligaynon.",
    },
    summary: { type: Type.STRING },
    reply: { type: Type.STRING },
  },
  required: [
    "category",
    "priority",
    "department",
    "confidence",
    "language",
    "summary",
    "reply",
  ],
  propertyOrdering: [
    "category",
    "priority",
    "department",
    "confidence",
    "language",
    "summary",
    "reply",
  ],
} as const;

const TRIAGE_SYSTEM_INSTRUCTION = `You are the central intake triage engine of eSumbong, a city-wide barangay complaint system in Iloilo City, Philippines.
Residents write in Hiligaynon, Filipino/Tagalog, English, or a mix of these. Read the message as written; never translate it before understanding it.

Choose exactly one category:
- electricity: power outages, fallen or dangling wires, damaged posts, broken streetlights.
- flooding: flooding, blocked drainage or canals, clogged estero, water rising into homes.
- illegal_logging: illegal tree cutting, timber transport, logging without permits.
- water_supply: no water, leaks, low pressure, dirty or interrupted supply.
- road_damage: potholes, cracked or sunken roads, damaged sidewalks.
- waste_management: uncollected garbage, illegal dumping, sanitation, foul smell, pests.
- public_safety: stray or aggressive animals, theft, threats, fights, unsafe public behaviour.
- noise_complaint: videoke, loud music, parties, persistent noise.
- infrastructure: bridges, footbridges, railings, public buildings, waiting sheds, street furniture.
- other: document requests, certificates, inquiries, and anything that fits nothing above.

Choose the language the resident actually wrote in:
- english: the sentences are English. Local place names, barangay names, "sumbong" used as the app name, and honorifics such as "po" do not change that on their own.
- hiligaynon: the message uses Hiligaynon wording (sang, kag, guba, palihog, subong, gab-i, madamo, indi, amon).
- filipino: the message uses Filipino/Tagalog wording (hindi, nasira, kapag, umuulan, ito, iyon, namin, kasi, lang).
- mixed: whole clauses or sentences alternate between two of these languages. A single borrowed word or one "po" is not mixed; use the language of the main body instead.
- Judge only by the Title and Message, never by the barangay, the city, the resident's category guess or the app name. English text from Iloilo City is still english.

Choose one urgency for complaint_priority:
- critical: imminent danger to life or property (live wires, deep flooding, collapsed structure, road obstruction at night, violence in progress).
- high: serious service failure or health risk without immediate danger (days without water, uncollected garbage, deep potholes, broken footbridge railing).
- normal: routine service requests, nuisances and repairs that can be scheduled.
- low: inquiries, minor cosmetic issues, information requests.

Rules:
- confidence is your calibrated certainty from 0.00 to 1.00. Use below ${AI_MANUAL_REVIEW_CONFIDENCE} when the text is ambiguous, mixes several unrelated issues, or relies on idioms whose meaning you cannot resolve.
- summary: one factual English sentence for staff, at most 200 characters.
- reply: 2 to 4 warm, professional sentences in the language you set for \`language\` (Hiligaynon stays Hiligaynon, Tagalog stays Tagalog, English stays English, mixed stays mixed). Acknowledge the report, name the barangay team that will act, and say the resident can follow updates on their tracking page. Never promise a specific date, never invent a resolution, and never repeat personal data.
- Respond with JSON only.`;

function clampConfidence(value: unknown): number {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number)) return AI_MANUAL_REVIEW_CONFIDENCE;
  return Math.min(1, Math.max(0, number));
}

function oneOf<T extends string>(value: unknown, options: readonly T[]): T | null {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : null;
}

function trimText(value: unknown, maxLength: number): string {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

/**
 * Classify one report: category, urgency, committee, confidence, language and
 * an initial reply draft. Returns null when Gemini is not configured or fails,
 * so intake can fall back to the resident's own category hint.
 */
export async function analyzeComplaint(input: {
  title: string;
  description: string;
  address: string;
  barangayName: string;
  categoryHint: ComplaintCategory;
}): Promise<TriageResult | { error: string } | null> {
  try {
    const raw = await generateStructured<Record<string, unknown>>({
      systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
      schema: TRIAGE_SCHEMA,
      temperature: 0.2,
      prompt: [
        `Barangay: ${maskPii(input.barangayName)}`,
        `Address given by the resident: ${maskPii(input.address)}`,
        `Resident's own category guess (may be wrong): ${CATEGORY_LABELS[input.categoryHint]}`,
        "Default urgency is Routine: only raise it when the message justifies it.",
        "",
        `Title: ${maskPii(input.title)}`,
        `Message: ${maskPii(input.description)}`,
      ].join("\n"),
    });

    if (!raw) return null;

    const category = oneOf(raw.category, COMPLAINT_CATEGORIES);
    const priority = oneOf(raw.priority, COMPLAINT_PRIORITIES);
    const language = oneOf(raw.language, LANGUAGES);

    if (!category || !priority || !language) {
      console.error("Gemini triage returned an unexpected shape:", raw);
      return null;
    }

    return {
      category,
      priority,
      department: oneOf(raw.department, DEPARTMENTS) ?? "Infrastructure and Utilities",
      confidence: clampConfidence(raw.confidence),
      language,
      summary: trimText(raw.summary, 240),
      reply: trimText(raw.reply, 1200),
      model: geminiModel(),
      source: "gemini",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Gemini triage failed for "${input.title}":`, message);
    return { error: message };
  }
}

const REPLY_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    language: { type: Type.STRING, enum: LANGUAGES },
    reply: { type: Type.STRING },
  },
  required: ["language", "reply"],
  propertyOrdering: ["language", "reply"],
} as const;

const REPLY_TONES = [
  "Standard: warm, clear and professional.",
  "Reassuring: acknowledge the inconvenience and stress that the resident may feel.",
  "Concise: keep it to two short sentences while staying warm.",
];

/**
 * Draft the staff reply in the resident's language. `variant` rotates the tone
 * so the Regenerate Draft button produces a genuinely different message.
 */
export async function draftStaffReply(
  report: {
    title: string;
    description: string;
    address: string;
    category: ComplaintCategory;
    barangayName: string;
  },
  variant = 0,
): Promise<
  | { language: DetectedLanguage; reply: string }
  | { error: string }
  | null
> {
  try {
    const raw = await generateStructured<Record<string, unknown>>({
      systemInstruction: `You draft replies for barangay staff in eSumbong, a Philippine complaint system in Iloilo City.
Write in the SAME language the resident used: Hiligaynon, Filipino/Tagalog, English, or the same mix.
Rules:
- 2 to 4 sentences, warm and professional, addressed to the resident.
- Acknowledge the specific issue and the place mentioned.
- Name the barangay team that will act (use the committee name only if it fits naturally).
- Promise action and say they can follow the case on their tracking page.
- Never promise a specific date or a completed fix, never invent details, never repeat personal data.
- Return JSON only.`,
      schema: REPLY_SCHEMA,
      temperature: 0.7,
      prompt: [
        `Tone: ${REPLY_TONES[Math.abs(variant) % REPLY_TONES.length]}`,
        `Barangay: ${maskPii(report.barangayName)}`,
        `Committee: ${CATEGORY_LABELS[report.category]}`,
        `Location: ${maskPii(report.address)}`,
        `Title: ${maskPii(report.title)}`,
        `Resident message: ${maskPii(report.description)}`,
      ].join("\n"),
    });

    if (!raw) return null;

    const language = oneOf(raw.language, LANGUAGES);
    const reply = trimText(raw.reply, 1500);
    if (!language || reply.length === 0) {
      console.error("Gemini reply draft returned an unexpected shape:", raw);
      return null;
    }

    return { language, reply };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Gemini reply draft failed:", message);
    return { error: message };
  }
}

function duplicateThreshold(): number {
  const configured = Number(process.env.AI_DUPLICATE_THRESHOLD);
  return Number.isFinite(configured) && configured > 0 && configured <= 1
    ? configured
    : 0.86;
}

/**
 * Compare a new report against open master tickets in the same barangay using
 * Gemini embeddings and cosine similarity. Only the best match above the
 * threshold is merged, and the caller still owns the final decision.
 */
export async function findDuplicateReport(input: {
  supabase: ServerSupabase;
  barangayId: string;
  title: string;
  description: string;
}): Promise<{ id: string; similarity: number } | null> {
  try {
    const { data, error } = await input.supabase
      .from("complaints")
      .select("id, title, description")
      .eq("barangay_id", input.barangayId)
      .is("duplicate_of", null)
      .in("status", OPEN_STATUSES)
      .order("created_at", { ascending: false })
      .limit(40);

    if (error) {
      console.error("Could not load duplicate candidates:", error.message);
      return null;
    }

    const candidates = data ?? [];
    if (candidates.length === 0) return null;

    const vectors = await embedTexts([
      maskPii(`${input.title}. ${input.description}`),
      ...candidates.map((candidate) =>
        maskPii(`${candidate.title}. ${candidate.description}`),
      ),
    ]);

    if (!vectors) return null;

    const [incoming, ...existing] = vectors;
    const threshold = duplicateThreshold();
    let best: { id: string; similarity: number } | null = null;

    candidates.forEach((candidate, index) => {
      const similarity = cosineSimilarity(incoming, existing[index]);
      if (similarity < threshold) return;
      if (!best || similarity > best.similarity) {
        best = { id: candidate.id, similarity: Number(similarity.toFixed(4)) };
      }
    });

    return best;
  } catch (error) {
    console.error(
      "Gemini duplicate matching failed:",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}

/**
 * Run triage and duplicate matching together. Neither step ever throws; the
 * pipeline reports what it could not do instead of blocking intake.
 */
export async function analyzeIntake(input: {
  supabase: ServerSupabase;
  barangayId: string;
  barangayName: string;
  title: string;
  description: string;
  address: string;
  categoryHint: ComplaintCategory;
}): Promise<{
  triage: TriageResult | { error: string } | null;
  duplicateOf: string | null;
}> {
  const [triage, duplicate] = await Promise.all([
    analyzeComplaint(input),
    findDuplicateReport({
      supabase: input.supabase,
      barangayId: input.barangayId,
      title: input.title,
      description: input.description,
    }),
  ]);

  return { triage, duplicateOf: duplicate?.id ?? null };
}
