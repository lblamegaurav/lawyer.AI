import { GoogleGenAI } from "@google/genai";

let cachedClient: GoogleGenAI | null = null;
let cachedApiKey: string | null = null;

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash-lite";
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
    throw new Error(
      "GEMINI_API_KEY is not configured in .env.local."
    );
  }

  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export async function generateGeminiText(
  contents: string,
  timeoutMs = 25000
): Promise<string> {
  const ai = getGeminiClient();
  const model = getGeminiModel();

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Request timed out.")), timeoutMs)
  );

  const response = await Promise.race([
    ai.models.generateContent({ model, contents }),
    timeoutPromise,
  ]);

  const text = response?.text?.trim();
  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }
  return text;
}

export async function extractImageTextWithGemini(params: {
  buffer: Buffer;
  mimeType: string;
  timeoutMs?: number;
}): Promise<string> {
  const ai = getGeminiClient();
  const model = getGeminiModel();
  const timeoutMs = params.timeoutMs ?? 25000;

  const timeoutPromise = new Promise<never>((_, reject) =>
    setTimeout(() => reject(new Error("Vision extraction timed out.")), timeoutMs)
  );

  const response = await Promise.race([
    ai.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType: params.mimeType,
            data: params.buffer.toString("base64"),
          },
        },
        "Extract all visible text and summarize key details from this legal document image cleanly. Do not invent any text that is not visible.",
      ],
    }),
    timeoutPromise,
  ]);

  return response?.text?.trim() || "[No readable text found in image]";
}

export function formatGeminiError(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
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
  return msg;
}
