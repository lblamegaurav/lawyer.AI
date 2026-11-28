import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getServiceSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import { extractClientIp } from "@/lib/security/admin-rate-limit";
import { createLocalSignedVaultToken, mutateLocalDb } from "@/lib/local-store/db";

const SIGNED_URL_TTL_SECONDS = 300; // Strict 5-minute signed URL lifetime

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const admin = await requireAdminSessionFromRequest(request);
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid lawyer profile ID." }, { status: 400 });
    }

    const expiresAt = new Date(Date.now() + SIGNED_URL_TTL_SECONDS * 1000).toISOString();

    if (!isSupabaseConfigured()) {
      const signedDocuments = await mutateLocalDb((db) => {
        const docs = db.lawyer_documents.filter(
          (d) => d.lawyer_profile_id === id && d.is_current
        );
        db.admin_audit_logs.push({
          id: crypto.randomUUID(),
          lawyer_profile_id: id,
          admin_identifier: admin.sub,
          action: "document_viewed",
          previous_status: null,
          new_status: null,
          reason: null,
          checklist_verified: null,
          ip_address: extractClientIp(request),
          user_agent: request.headers.get("user-agent") ?? "unknown",
          created_at: new Date().toISOString(),
        });

        return docs.map((doc) => {
          const token = createLocalSignedVaultToken(
            {
              storagePath: doc.storage_path,
              mimeType: doc.mime_type,
              filename: doc.original_filename,
            },
            SIGNED_URL_TTL_SECONDS
          );
          return {
            id: doc.id,
            documentType: doc.document_type,
            originalFilename: doc.original_filename,
            mimeType: doc.mime_type,
            fileSizeBytes: doc.file_size_bytes,
            sha256Checksum: doc.sha256_checksum,
            uploadedAt: doc.uploaded_at,
            signedUrl: `/api/local-vault/${token}`,
            expiresAt,
            ttlSeconds: SIGNED_URL_TTL_SECONDS,
          };
        });
      });

      return NextResponse.json({
        documents: signedDocuments,
        expiresAt,
        ttlSeconds: SIGNED_URL_TTL_SECONDS,
      });
    }

    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();

    const { data: docs, error: docsErr } = await adminClient
      .from("lawyer_documents")
      .select(
        "id, document_type, storage_bucket, storage_path, original_filename, mime_type, file_size_bytes, sha256_checksum, uploaded_at"
      )
      .eq("lawyer_profile_id", id)
      .eq("is_current", true);

    if (docsErr) {
      return NextResponse.json(
        { error: `Failed to retrieve document metadata: ${docsErr.message}` },
        { status: 500 }
      );
    }

    const signedDocuments = await Promise.all(
      (docs ?? []).map(async (doc) => {
        const { data: signed, error: signErr } = await adminClient.storage
          .from(doc.storage_bucket || storageBucket)
          .createSignedUrl(doc.storage_path, SIGNED_URL_TTL_SECONDS);

        if (signErr || !signed?.signedUrl) {
          throw new Error(
            `Unable to generate 5-minute signed URL for ${doc.document_type}: ${signErr?.message ?? "unknown error"}`
          );
        }

        return {
          id: doc.id,
          documentType: doc.document_type as "bar_certificate" | "govt_id",
          originalFilename: doc.original_filename,
          mimeType: doc.mime_type as "application/pdf" | "image/jpeg" | "image/png",
          fileSizeBytes: doc.file_size_bytes,
          sha256Checksum: doc.sha256_checksum,
          uploadedAt: doc.uploaded_at,
          signedUrl: signed.signedUrl,
          expiresAt,
          ttlSeconds: SIGNED_URL_TTL_SECONDS,
        };
      })
    );

    await adminClient.from("admin_audit_logs").insert({
      lawyer_profile_id: id,
      admin_identifier: admin.sub,
      action: "document_viewed",
      ip_address: extractClientIp(request),
      user_agent: request.headers.get("user-agent") ?? "unknown",
    });

    return NextResponse.json({
      documents: signedDocuments,
      expiresAt,
      ttlSeconds: SIGNED_URL_TTL_SECONDS,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to issue signed URLs." },
      { status: 500 }
    );
  }
}
