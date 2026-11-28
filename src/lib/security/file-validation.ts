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
  documentType: "bar_certificate" | "govt_id" | "avatar",
  extension: "pdf" | "jpg" | "png"
): string {
  return `${userId}/${documentType}_${crypto.randomUUID()}.${extension}`;
}
