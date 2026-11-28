import mammoth from "mammoth";
import {
  extractDocumentWithGemini,
  extractImageTextWithGemini,
  isGeminiConfigured,
} from "@/lib/ai/gemini";

export async function extractDocumentText(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";

  if (ext === "txt" || ext === "md" || ext === "csv") {
    const txt = buffer.toString("utf-8").trim();
    return txt || `[Empty text file: ${fileName}]`;
  }

  if (ext === "docx") {
    const result = await mammoth.extractRawText({ buffer });
    const text = result.value.trim();
    return text || `[DOCX Document: ${fileName} — no text content extracted]`;
  }

  if (ext === "pdf") {
    const { PDFParse } = await import("pdf-parse");
    const parser = new PDFParse({ data: buffer });
    try {
      const data = await parser.getText();
      const header = data.total ? `[PDF Document - ${data.total} page(s)]\n` : "";
      const extracted = data.text?.trim() || "";
      if (extracted.length >= 20) {
        return `${header}${extracted}`;
      }

      if (isGeminiConfigured() && process.env.VITEST !== "true") {
        try {
          const ocrText = await extractDocumentWithGemini({
            buffer,
            mimeType: "application/pdf",
          });
          if (ocrText.trim()) {
            return `${header}${ocrText.trim()}`;
          }
        } catch {
          // Fall through cleanly if scanned PDF vision OCR is unavailable
        }
      }

      return extracted
        ? `${header}${extracted}`
        : `${header}[Scanned PDF or image-only document: ${fileName}]`;
    } finally {
      await parser.destroy();
    }
  }

  if (ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp") {
    const mimeType =
      ext === "png"
        ? "image/png"
        : ext === "webp"
        ? "image/webp"
        : "image/jpeg";

    if (isGeminiConfigured() && process.env.VITEST !== "true") {
      return extractImageTextWithGemini({ buffer, mimeType });
    }
    return `Uploaded Image Exhibit: ${fileName} (${Math.max(
      1,
      Math.round(buffer.length / 1024)
    )} KB).`;
  }

  throw new Error(
    `Unsupported file format (.${ext}). Supported formats: PDF, DOCX, TXT, CSV, JPG, PNG, WEBP.`
  );
}
