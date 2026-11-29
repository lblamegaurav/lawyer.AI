import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedLawyerUserId } from "@/lib/auth/lawyer-session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getServiceSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import { lawyerResubmitSchema } from "@/lib/validation/auth";
import {
  buildPrivateStoragePath,
  validateUploadedDocument,
  type ValidatedDocument,
} from "@/lib/security/file-validation";
import {
  mutateLocalDb,
  readLocalDb,
  removeVaultFiles,
  writeVaultFile,
} from "@/lib/local-store/db";
import {
  refreshLawyerSyncCookies,
  syncLocalDbFromBrowserCookies,
} from "@/lib/local-store/browser-sync";

export async function POST(request: Request) {
  const uploadedPaths: string[] = [];
  const useCloud = isSupabaseConfigured();

  try {
    const userId = await getAuthenticatedLawyerUserId();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }

    const formData = await request.formData();
    const barFile = formData.get("barDocument") as File | null;
    const govtFile = formData.get("govtIdDocument") as File | null;

    const rawUpdates: Record<string, string | undefined> = {
      stateBarCouncil: formData.get("stateBarCouncil")?.toString() || undefined,
      barEnrollmentNumber: formData.get("barEnrollmentNumber")?.toString() || undefined,
      copNumber: formData.get("copNumber")?.toString() || undefined,
      yearOfEnrollment: formData.get("yearOfEnrollment")?.toString() || undefined,
    };

    const parsedFields = lawyerResubmitSchema.safeParse(rawUpdates);
    if (!parsedFields.success) {
      return NextResponse.json(
        { error: parsedFields.error.issues[0]?.message ?? "Invalid credential fields." },
        { status: 400 }
      );
    }

    const hasBarUpload = barFile instanceof File && barFile.size > 0;
    const hasGovtUpload = govtFile instanceof File && govtFile.size > 0;

    if (!hasBarUpload && !hasGovtUpload) {
      return NextResponse.json(
        {
          error:
            "Upload at least one updated verification document (Bar ID/COP or Government Photo ID) to resubmit.",
        },
        { status: 400 }
      );
    }

    let validatedBar: ValidatedDocument | null = null;
    let validatedGovt: ValidatedDocument | null = null;

    if (hasBarUpload) {
      validatedBar = await validateUploadedDocument(
        barFile,
        "Updated Bar Council ID / Certificate of Practice"
      );
    }
    if (hasGovtUpload) {
      validatedGovt = await validateUploadedDocument(
        govtFile,
        "Updated Government Photo ID"
      );
    }

    const updates = parsedFields.data;

    if (!useCloud) {
      await syncLocalDbFromBrowserCookies(userId);
      if (validatedBar) {
        const path = buildPrivateStoragePath(
          userId,
          "bar_certificate",
          validatedBar.extension
        );
        await writeVaultFile(path, validatedBar.buffer);
        uploadedPaths.push(path);
      }
      if (validatedGovt) {
        const path = buildPrivateStoragePath(userId, "govt_id", validatedGovt.extension);
        await writeVaultFile(path, validatedGovt.buffer);
        uploadedPaths.push(path);
      }

      const result = await mutateLocalDb((db) => {
        const profile = db.lawyer_profiles.find((p) => p.user_id === userId);
        if (!profile) {
          return { status: 404, error: "Lawyer profile not found.", resubmissionCount: 0 };
        }
        if (profile.verification_status !== "rejected") {
          return {
            status: 403,
            error: "Resubmission is only permitted for rejected verification applications.",
            resubmissionCount: 0,
          };
        }

        if (
          updates.barEnrollmentNumber &&
          updates.barEnrollmentNumber !== profile.bar_enrollment_number &&
          db.lawyer_profiles.some(
            (p) =>
              p.id !== profile.id &&
              p.bar_enrollment_number === updates.barEnrollmentNumber
          )
        ) {
          return {
            status: 409,
            error: `Bar Enrollment Number ${updates.barEnrollmentNumber} is already registered.`,
            resubmissionCount: 0,
          };
        }

        if (
          updates.copNumber &&
          updates.copNumber !== profile.cop_number &&
          db.lawyer_profiles.some(
            (p) => p.id !== profile.id && p.cop_number === updates.copNumber
          )
        ) {
          return {
            status: 409,
            error: `COP Number ${updates.copNumber} is already registered.`,
            resubmissionCount: 0,
          };
        }

        const nowIso = new Date().toISOString();
        let pathIdx = 0;

        if (validatedBar) {
          const barPath = uploadedPaths[pathIdx++];
          for (const d of db.lawyer_documents) {
            if (
              d.lawyer_profile_id === profile.id &&
              d.document_type === "bar_certificate" &&
              d.is_current
            ) {
              d.is_current = false;
            }
          }
          db.lawyer_documents.push({
            id: crypto.randomUUID(),
            lawyer_profile_id: profile.id,
            user_id: userId,
            document_type: "bar_certificate",
            storage_bucket: "local-vault",
            storage_path: barPath,
            original_filename: validatedBar.sanitizedOriginalName,
            mime_type: validatedBar.mimeType,
            file_size_bytes: validatedBar.sizeBytes,
            sha256_checksum: validatedBar.sha256Checksum,
            is_current: true,
            uploaded_at: nowIso,
          });
        }

        if (validatedGovt) {
          const govtPath = uploadedPaths[pathIdx++];
          for (const d of db.lawyer_documents) {
            if (
              d.lawyer_profile_id === profile.id &&
              d.document_type === "govt_id" &&
              d.is_current
            ) {
              d.is_current = false;
            }
          }
          db.lawyer_documents.push({
            id: crypto.randomUUID(),
            lawyer_profile_id: profile.id,
            user_id: userId,
            document_type: "govt_id",
            storage_bucket: "local-vault",
            storage_path: govtPath,
            original_filename: validatedGovt.sanitizedOriginalName,
            mime_type: validatedGovt.mimeType,
            file_size_bytes: validatedGovt.sizeBytes,
            sha256_checksum: validatedGovt.sha256Checksum,
            is_current: true,
            uploaded_at: nowIso,
          });
        }

        profile.state_bar_council = updates.stateBarCouncil ?? profile.state_bar_council;
        profile.bar_enrollment_number =
          updates.barEnrollmentNumber ?? profile.bar_enrollment_number;
        profile.cop_number = updates.copNumber ?? profile.cop_number;
        profile.year_of_enrollment =
          updates.yearOfEnrollment ?? profile.year_of_enrollment;
        profile.verification_status = "pending";
        profile.resubmission_count += 1;
        profile.resubmitted_at = nowIso;
        profile.rejection_reason = null;
        profile.rejected_at = null;
        profile.updated_at = nowIso;

        return {
          status: 200,
          error: null,
          resubmissionCount: profile.resubmission_count,
        };
      });

      if (result.error) {
        await removeVaultFiles(uploadedPaths);
        return NextResponse.json({ error: result.error }, { status: result.status });
      }

      const latestDb = await readLocalDb();
      const response = NextResponse.json({
        status: "pending",
        resubmissionCount: result.resubmissionCount,
        redirectTo: "/verification-pending",
      });
      await refreshLawyerSyncCookies(response, request, latestDb, userId);
      return response;
    }

    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();

    const { data: profile, error: profileErr } = await adminClient
      .from("lawyer_profiles")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (profileErr || !profile) {
      return NextResponse.json({ error: "Lawyer profile not found." }, { status: 404 });
    }

    if (profile.verification_status !== "rejected") {
      return NextResponse.json(
        { error: "Resubmission is only permitted for rejected verification applications." },
        { status: 403 }
      );
    }

    if (
      updates.barEnrollmentNumber &&
      updates.barEnrollmentNumber !== profile.bar_enrollment_number
    ) {
      const { data: dupBar } = await adminClient
        .from("lawyer_profiles")
        .select("id")
        .eq("bar_enrollment_number", updates.barEnrollmentNumber)
        .neq("id", profile.id)
        .maybeSingle();
      if (dupBar) {
        return NextResponse.json(
          { error: `Bar Enrollment Number ${updates.barEnrollmentNumber} is already registered.` },
          { status: 409 }
        );
      }
    }

    if (updates.copNumber && updates.copNumber !== profile.cop_number) {
      const { data: dupCop } = await adminClient
        .from("lawyer_profiles")
        .select("id")
        .eq("cop_number", updates.copNumber)
        .neq("id", profile.id)
        .maybeSingle();
      if (dupCop) {
        return NextResponse.json(
          { error: `COP Number ${updates.copNumber} is already registered.` },
          { status: 409 }
        );
      }
    }

    const newDocsToInsert: Array<Record<string, unknown>> = [];
    const replacedTypes: Array<"bar_certificate" | "govt_id"> = [];

    if (validatedBar) {
      const path = buildPrivateStoragePath(
        userId,
        "bar_certificate",
        validatedBar.extension
      );
      const { error: uploadErr } = await adminClient.storage
        .from(storageBucket)
        .upload(path, validatedBar.buffer, {
          contentType: validatedBar.mimeType,
          upsert: false,
        });
      if (uploadErr) {
        throw new Error(`Bar document upload failed: ${uploadErr.message}`);
      }
      uploadedPaths.push(path);
      replacedTypes.push("bar_certificate");
      newDocsToInsert.push({
        lawyer_profile_id: profile.id,
        user_id: userId,
        document_type: "bar_certificate",
        storage_bucket: storageBucket,
        storage_path: path,
        original_filename: validatedBar.sanitizedOriginalName,
        mime_type: validatedBar.mimeType,
        file_size_bytes: validatedBar.sizeBytes,
        sha256_checksum: validatedBar.sha256Checksum,
        is_current: true,
      });
    }

    if (validatedGovt) {
      const path = buildPrivateStoragePath(userId, "govt_id", validatedGovt.extension);
      const { error: uploadErr } = await adminClient.storage
        .from(storageBucket)
        .upload(path, validatedGovt.buffer, {
          contentType: validatedGovt.mimeType,
          upsert: false,
        });
      if (uploadErr) {
        if (uploadedPaths.length > 0) {
          await adminClient.storage.from(storageBucket).remove(uploadedPaths);
        }
        throw new Error(`Government ID upload failed: ${uploadErr.message}`);
      }
      uploadedPaths.push(path);
      replacedTypes.push("govt_id");
      newDocsToInsert.push({
        lawyer_profile_id: profile.id,
        user_id: userId,
        document_type: "govt_id",
        storage_bucket: storageBucket,
        storage_path: path,
        original_filename: validatedGovt.sanitizedOriginalName,
        mime_type: validatedGovt.mimeType,
        file_size_bytes: validatedGovt.sizeBytes,
        sha256_checksum: validatedGovt.sha256Checksum,
        is_current: true,
      });
    }

    await adminClient
      .from("lawyer_documents")
      .update({ is_current: false })
      .eq("lawyer_profile_id", profile.id)
      .in("document_type", replacedTypes)
      .eq("is_current", true);

    const { error: docErr } = await adminClient
      .from("lawyer_documents")
      .insert(newDocsToInsert);

    if (docErr) {
      if (uploadedPaths.length > 0) {
        await adminClient.storage.from(storageBucket).remove(uploadedPaths);
      }
      return NextResponse.json(
        { error: "Failed to record updated documents." },
        { status: 500 }
      );
    }

    const { error: updateErr } = await adminClient
      .from("lawyer_profiles")
      .update({
        state_bar_council: updates.stateBarCouncil ?? profile.state_bar_council,
        bar_enrollment_number:
          updates.barEnrollmentNumber ?? profile.bar_enrollment_number,
        cop_number: updates.copNumber ?? profile.cop_number,
        year_of_enrollment: updates.yearOfEnrollment ?? profile.year_of_enrollment,
        verification_status: "pending",
        resubmission_count: profile.resubmission_count + 1,
        resubmitted_at: new Date().toISOString(),
        rejection_reason: null,
        rejected_at: null,
      })
      .eq("id", profile.id);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to reset verification status to pending." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      status: "pending",
      resubmissionCount: profile.resubmission_count + 1,
      redirectTo: "/verification-pending",
    });
  } catch (err) {
    if (!useCloud && uploadedPaths.length > 0) {
      await removeVaultFiles(uploadedPaths).catch(() => {});
    } else if (useCloud && uploadedPaths.length > 0) {
      const adminClient = createSupabaseAdminClient();
      const { storageBucket } = getServiceSupabaseEnv();
      await adminClient.storage.from(storageBucket).remove(uploadedPaths).catch(() => {});
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Resubmission failed." },
      { status: 400 }
    );
  }
}
