import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

const DEFAULT_MODEL_CANDIDATES = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
] as const;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
}

function getModelCandidates(): string[] {
  const configured = getGeminiModel();
  return Array.from(new Set([configured, ...DEFAULT_MODEL_CANDIDATES]));
}

export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return false;
  if (key.includes("PASTE_GEMINI_API_KEY")) return false;
  return true;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.includes("PASTE_GEMINI_API_KEY")) {
    throw new Error("GEMINI_API_KEY is not configured in .env.local.");
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

function isRetryableModelError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("quota") ||
    msg.includes("resource_exhausted") ||
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("503") ||
    msg.includes("unavailable")
  );
}

async function generateWithCandidateModels(params: {
  contents:
    | string
    | Array<
        | string
        | {
            inlineData: {
              mimeType: string;
              data: string;
            };
          }
      >;
  timeoutMs: number;
  maxOutputTokens?: number;
}): Promise<string> {
  const ai = getGeminiClient();
  const candidates = getModelCandidates();
  let lastError: unknown = null;

  for (const model of candidates) {
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Request timed out.")), params.timeoutMs)
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: params.contents,
          config: {
            maxOutputTokens: params.maxOutputTokens ?? 8192,
          },
        }),
        timeoutPromise,
      ]);

      const text = response?.text?.trim();
      if (text) return text;
      lastError = new Error(`Model ${model} returned an empty response.`);
    } catch (err) {
      lastError = err;
      if (!isRetryableModelError(err)) {
        throw err;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Gemini failed across configured models.");
}

export async function generateGeminiText(
  contents: string,
  timeoutMs = 60000
): Promise<string> {
  return generateWithCandidateModels({
    contents,
    timeoutMs,
    maxOutputTokens: 8192,
  });
}

export async function extractDocumentWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  timeoutMs?: number;
}): Promise<string> {
  return generateWithCandidateModels({
    contents: [
      {
        inlineData: {
          mimeType: params.mimeType,
          data: params.buffer.toString("base64"),
        },
      },
      "Transcribe and extract all visible text, dates, party names, amounts, clauses, and key particulars from this legal document cleanly and completely without omission. Do not invent any text that is not present.",
    ],
    timeoutMs: params.timeoutMs ?? 60000,
    maxOutputTokens: 8192,
  });
}

export async function extractImageTextWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  timeoutMs?: number;
}): Promise<string> {
  try {
    return await extractDocumentWithGemini(params);
  } catch {
    return "[No readable text found in image]";
  }
}

export function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const sanitized = msg.replace(/AIza[0-9A-Za-z_-]{10,}|AQ\.[0-9A-Za-z._-]{10,}/g, "[REDACTED_KEY]");
  const lower = sanitized.toLowerCase();
  if (
    lower.includes("api_key") ||
    lower.includes("api key") ||
    lower.includes("unauthorized") ||
    lower.includes("401")
  ) {
    return "Invalid or missing Gemini API key.";
  }
  if (lower.includes("quota") || lower.includes("rate limit") || lower.includes("429")) {
    return "Gemini API rate limit exceeded. Please retry shortly.";
  }
  if (lower.includes("503") || lower.includes("unavailable") || lower.includes("high demand")) {
    return "Gemini is temporarily busy. Please retry shortly.";
  }
  if (lower.includes("timeout") || lower.includes("timed out")) {
    return "Gemini request timed out. Please try again.";
  }
  return sanitized;
}
