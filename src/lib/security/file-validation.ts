import crypto from "node:crypto";
import { sha256Hex } from "@/lib/security/crypto";

export const MAX_DOCUMENT_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export type AllowedDocumentMime = "application/pdf" | "image/jpeg" | "image/png";
export type AllowedImageMime = "image/jpeg" | "image/png";

export interface ValidatedFile<TMime extends string = AllowedDocumentMime> {
  mimeType: TMime;
  extension: "pdf" | "jpg" | "png";
  sizeBytes: number;
  sha256Checksum: string;
  sanitizedOriginalName: string;
  buffer: Buffer;
}

export type ValidatedDocument = ValidatedFile<AllowedDocumentMime>;
export type ValidatedAvatar = ValidatedFile<AllowedImageMime>;

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const PDF_MAGIC = Buffer.from("%PDF-", "ascii");

function detectMimeByMagicBytes(buffer: Buffer): {
  mimeType: AllowedDocumentMime;
  extension: "pdf" | "jpg" | "png";
} | null {
  if (buffer.length >= 5 && buffer.subarray(0, 5).equals(PDF_MAGIC)) {
    return { mimeType: "application/pdf", extension: "pdf" };
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(PNG_MAGIC)) {
    return { mimeType: "image/png", extension: "png" };
  }
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return { mimeType: "image/jpeg", extension: "jpg" };
  }
  return null;
}

export function sanitizeOriginalFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || "document";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  return cleaned || "document";
}

async function validateUploadedFile<TMime extends AllowedDocumentMime>(
  file: File | null | undefined,
  label: string,
  options: { maxBytes: number; maxMbLabel: string; allowedMimes: readonly TMime[] }
): Promise<ValidatedFile<TMime>> {
  if (!file || !(file instanceof File)) {
    throw new Error(`${label} is required.`);
  }
  if (file.size <= 0) {
    throw new Error(`${label} cannot be empty.`);
  }
  if (file.size > options.maxBytes) {
    throw new Error(`${label} exceeds the ${options.maxMbLabel} maximum file size.`);
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  if (buffer.length > options.maxBytes) {
    throw new Error(`${label} exceeds the ${options.maxMbLabel} maximum file size.`);
  }

  const detected = detectMimeByMagicBytes(buffer);
  if (
    !detected ||
    !options.allowedMimes.includes(detected.mimeType as TMime)
  ) {
    throw new Error(
      `${label} failed binary file signature inspection. Accepted formats: ${options.allowedMimes.join(", ")}.`
    );
  }

  return {
    mimeType: detected.mimeType as TMime,
    extension: detected.extension,
    sizeBytes: buffer.length,
    sha256Checksum: sha256Hex(buffer),
    sanitizedOriginalName: sanitizeOriginalFilename(file.name),
    buffer,
  };
}

export async function validateUploadedDocument(
  file: File | null | undefined,
  label: string
): Promise<ValidatedDocument> {
  return validateUploadedFile<AllowedDocumentMime>(file, label, {
    maxBytes: MAX_DOCUMENT_BYTES,
    maxMbLabel: "5 MB",
    allowedMimes: ["application/pdf", "image/jpeg", "image/png"],
  });
}

export async function validateUploadedAvatar(
  file: File | null | undefined
): Promise<ValidatedAvatar> {
  return validateUploadedFile<AllowedImageMime>(file, "Profile Photo", {
    maxBytes: MAX_AVATAR_BYTES,
    maxMbLabel: "2 MB",
    allowedMimes: ["image/jpeg", "image/png"],
  });
}

export function buildPrivateStoragePath(
  userId: string,
  documentType: "bar_certificate" | "govt_id" | "avatar" | "case_source",
  extension: "pdf" | "docx" | "jpg" | "png" | "webp" | "txt"
): string {
  return `${userId}/${documentType}_${crypto.randomUUID()}.${extension}`;
}

export interface ValidatedCaseAttachment {
  mimeType:
    | "application/pdf"
    | "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    | "image/jpeg"
    | "image/png"
    | "image/webp"
    | "text/plain";
  extension: "pdf" | "docx" | "jpg" | "png" | "webp" | "txt";
  docType: "pdf" | "docx" | "image" | "note";
  sizeBytes: number;
  sha256Checksum: string;
  sanitizedOriginalName: string;
  buffer: Buffer;
  extractedText: string;
}

const ZIP_MAGIC = Buffer.from([0x50, 0x4b, 0x03, 0x04]);

function isWebpBuffer(buffer: Buffer): boolean {
  return (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  );
}

export async function validateUploadedCaseAttachment(
  file: File | null | undefined
): Promise<ValidatedCaseAttachment> {
  if (!file || !(file instanceof File)) {
    throw new Error("Attachment file is required.");
  }
  if (file.size <= 0) {
    throw new Error("Attachment cannot be empty.");
  }
  if (file.size > MAX_DOCUMENT_BYTES) {
    throw new Error("Attachment exceeds the 5 MB maximum file size.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length > MAX_DOCUMENT_BYTES) {
    throw new Error("Attachment exceeds the 5 MB maximum file size.");
  }

  const sanitizedName = sanitizeOriginalFilename(file.name);
  const lower = sanitizedName.toLowerCase();

  const detected = detectMimeByMagicBytes(buffer);
  if (detected) {
    const docType = detected.extension === "pdf" ? "pdf" : "image";
    return {
      mimeType: detected.mimeType,
      extension: detected.extension,
      docType,
      sizeBytes: buffer.length,
      sha256Checksum: sha256Hex(buffer),
      sanitizedOriginalName: sanitizedName,
      buffer,
      extractedText:
        docType === "pdf"
          ? `Uploaded PDF Document: ${sanitizedName} (${Math.max(1, Math.round(buffer.length / 1024))} KB).`
          : `Uploaded Image Exhibit: ${sanitizedName} (${Math.max(1, Math.round(buffer.length / 1024))} KB).`,
    };
  }

  if (isWebpBuffer(buffer)) {
    return {
      mimeType: "image/webp",
      extension: "webp",
      docType: "image",
      sizeBytes: buffer.length,
      sha256Checksum: sha256Hex(buffer),
      sanitizedOriginalName: sanitizedName,
      buffer,
      extractedText: `Uploaded Image Exhibit: ${sanitizedName} (${Math.max(1, Math.round(buffer.length / 1024))} KB).`,
    };
  }

  if (lower.endsWith(".docx") && buffer.length >= 4 && buffer.subarray(0, 4).equals(ZIP_MAGIC)) {
    return {
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: "docx",
      docType: "docx",
      sizeBytes: buffer.length,
      sha256Checksum: sha256Hex(buffer),
      sanitizedOriginalName: sanitizedName,
      buffer,
      extractedText: `Uploaded Word Document: ${sanitizedName} (${Math.max(1, Math.round(buffer.length / 1024))} KB).`,
    };
  }

  const isTextCandidate =
    file.type.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv");
  const hasNullBytes = buffer.includes(0);
  if (isTextCandidate && !hasNullBytes) {
    const textContent = buffer.toString("utf8").slice(0, 20000).trim();
    if (!textContent) {
      throw new Error("Text attachment cannot be empty.");
    }
    return {
      mimeType: "text/plain",
      extension: "txt",
      docType: "note",
      sizeBytes: buffer.length,
      sha256Checksum: sha256Hex(buffer),
      sanitizedOriginalName: sanitizedName,
      buffer,
      extractedText: textContent,
    };
  }

  throw new Error(
    "Attachment failed signature inspection. Accepted formats: PDF, DOCX, JPG, PNG, WEBP, or TXT."
  );
}
