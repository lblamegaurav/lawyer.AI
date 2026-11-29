import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { lawyerRegistrationFieldsSchema } from "@/lib/validation/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getOtpSigningSecret,
  getServiceSupabaseEnv,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  hashScryptPassword,
  verifyOtpVerificationToken,
} from "@/lib/security/crypto";
import {
  buildPrivateStoragePath,
  validateUploadedDocument,
} from "@/lib/security/file-validation";
import {
  LOCAL_LAWYER_SESSION_COOKIE,
  makeDefaultProfile,
  mutateLocalDb,
  removeVaultFiles,
  signLocalLawyerSessionJwt,
  writeVaultFile,
} from "@/lib/local-store/db";
import {
  setLawyerContextCookie,
  setLawyerRegistryCookie,
} from "@/lib/local-store/browser-sync";

export async function POST(request: Request) {
  const uploadedPaths: string[] = [];
  let createdAuthUserId: string | null = null;
  const useCloud = isSupabaseConfigured();

  async function rollbackCloud() {
    if (!useCloud) return;
    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();
    if (uploadedPaths.length > 0) {
      await adminClient.storage.from(storageBucket).remove(uploadedPaths).catch(() => {});
    }
    if (createdAuthUserId) {
      await adminClient.auth.admin.deleteUser(createdAuthUserId).catch(() => {});
    }
  }

  try {
    const formData = await request.formData();

    const rawFields = {
      fullName: String(formData.get("fullName") ?? ""),
      email: String(formData.get("email") ?? ""),
      mobileNumber: String(formData.get("mobileNumber") ?? ""),
      password: String(formData.get("password") ?? ""),
      stateBarCouncil: String(formData.get("stateBarCouncil") ?? ""),
      barEnrollmentNumber: String(formData.get("barEnrollmentNumber") ?? ""),
      copNumber: String(formData.get("copNumber") ?? ""),
      yearOfEnrollment: String(formData.get("yearOfEnrollment") ?? ""),
      emailVerificationToken: String(formData.get("emailVerificationToken") ?? ""),
      mobileVerificationToken: String(formData.get("mobileVerificationToken") ?? ""),
    };

    const parsed = lawyerRegistrationFieldsSchema.safeParse(rawFields);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Validation failed.",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const fields = parsed.data;
    const otpSecret = getOtpSigningSecret();

    const emailVerified = verifyOtpVerificationToken(
      fields.emailVerificationToken,
      { channel: "email", purpose: "registration", target: fields.email },
      otpSecret
    );
    if (!emailVerified) {
      return NextResponse.json(
        { error: "Email OTP verification is missing, expired, or does not match email address." },
        { status: 400 }
      );
    }

    const mobileVerified = verifyOtpVerificationToken(
      fields.mobileVerificationToken,
      { channel: "sms", purpose: "registration", target: fields.mobileNumber },
      otpSecret
    );
    if (!mobileVerified) {
      return NextResponse.json(
        { error: "Mobile OTP verification is missing, expired, or does not match mobile number." },
        { status: 400 }
      );
    }

    const barDocFile = formData.get("barDocument") as File | null;
    const govtIdFile = formData.get("govtIdDocument") as File | null;

    let validatedBarDoc;
    let validatedGovtDoc;
    try {
      validatedBarDoc = await validateUploadedDocument(
        barDocFile,
        "State Bar Council ID / Certificate of Practice"
      );
      validatedGovtDoc = await validateUploadedDocument(
        govtIdFile,
        "Government Photo ID"
      );
    } catch (fileErr) {
      return NextResponse.json(
        { error: fileErr instanceof Error ? fileErr.message : "Invalid document upload." },
        { status: 400 }
      );
    }

    // ------------------------------------------------------------------------
    // Local Persistent Store Runtime (when Cloud Supabase env is unconfigured)
    // ------------------------------------------------------------------------
    if (!useCloud) {
      const userId = crypto.randomUUID();
      const barStoragePath = buildPrivateStoragePath(
        userId,
        "bar_certificate",
        validatedBarDoc.extension
      );
      const govtStoragePath = buildPrivateStoragePath(
        userId,
        "govt_id",
        validatedGovtDoc.extension
      );

      try {
        await writeVaultFile(barStoragePath, validatedBarDoc.buffer);
        uploadedPaths.push(barStoragePath);
        await writeVaultFile(govtStoragePath, validatedGovtDoc.buffer);
        uploadedPaths.push(govtStoragePath);

        const regResult = await mutateLocalDb((db) => {
          if (db.users.some((u) => u.email.toLowerCase() === fields.email)) {
            return { conflict: "An account with this email address already exists.", snapshot: null };
          }
          if (db.users.some((u) => u.mobile_number === fields.mobileNumber)) {
            return { conflict: "An account with this mobile number already exists.", snapshot: null };
          }
          if (
            db.lawyer_profiles.some(
              (p) => p.bar_enrollment_number === fields.barEnrollmentNumber
            )
          ) {
            return {
              conflict: `Bar Enrollment Number ${fields.barEnrollmentNumber} is already registered in the Registry.`,
              snapshot: null,
            };
          }
          if (db.lawyer_profiles.some((p) => p.cop_number === fields.copNumber)) {
            return {
              conflict: `AIBE / COP Number ${fields.copNumber} is already registered.`,
              snapshot: null,
            };
          }

          const nowIso = new Date().toISOString();
          const newUser = {
            id: userId,
            full_name: fields.fullName,
            email: fields.email,
            mobile_number: fields.mobileNumber,
            password_hash: hashScryptPassword(fields.password),
            role: "lawyer" as const,
            email_verified: true,
            mobile_verified: true,
            created_at: nowIso,
          };
          db.users.push(newUser);

          const profile = makeDefaultProfile({
            userId,
            stateBarCouncil: fields.stateBarCouncil,
            barEnrollmentNumber: fields.barEnrollmentNumber,
            copNumber: fields.copNumber,
            yearOfEnrollment: fields.yearOfEnrollment,
          });
          db.lawyer_profiles.push(profile);

          const docs = [
            {
              id: crypto.randomUUID(),
              lawyer_profile_id: profile.id,
              user_id: userId,
              document_type: "bar_certificate" as const,
              storage_bucket: "local-vault",
              storage_path: barStoragePath,
              original_filename: validatedBarDoc.sanitizedOriginalName,
              mime_type: validatedBarDoc.mimeType,
              file_size_bytes: validatedBarDoc.sizeBytes,
              sha256_checksum: validatedBarDoc.sha256Checksum,
              is_current: true,
              uploaded_at: nowIso,
            },
            {
              id: crypto.randomUUID(),
              lawyer_profile_id: profile.id,
              user_id: userId,
              document_type: "govt_id" as const,
              storage_bucket: "local-vault",
              storage_path: govtStoragePath,
              original_filename: validatedGovtDoc.sanitizedOriginalName,
              mime_type: validatedGovtDoc.mimeType,
              file_size_bytes: validatedGovtDoc.sizeBytes,
              sha256_checksum: validatedGovtDoc.sha256Checksum,
              is_current: true,
              uploaded_at: nowIso,
            },
          ];
          db.lawyer_documents.push(...docs);

          return {
            conflict: null,
            snapshot: { user: newUser, profile, documents: docs },
          };
        });

        if (regResult.conflict || !regResult.snapshot) {
          await removeVaultFiles(uploadedPaths);
          return NextResponse.json(
            { error: regResult.conflict ?? "Registration conflict." },
            { status: 409 }
          );
        }

        const sessionToken = await signLocalLawyerSessionJwt(userId);
        const response = NextResponse.json(
          {
            status: "pending",
            redirectTo: "/verification-pending",
            barEnrollmentNumber: fields.barEnrollmentNumber,
          },
          { status: 201 }
        );
        response.cookies.set({
          name: LOCAL_LAWYER_SESSION_COOKIE,
          value: sessionToken,
          httpOnly: true,
          secure: isSecureRequest(request),
          sameSite: "lax",
          path: "/",
          maxAge: 7 * 24 * 60 * 60,
        });
        setLawyerContextCookie(response, request, regResult.snapshot);
        setLawyerRegistryCookie(response, request, regResult.snapshot);
        return response;
      } catch (localErr) {
        await removeVaultFiles(uploadedPaths);
        throw localErr;
      }
    }

    // ------------------------------------------------------------------------
    // Cloud Supabase Runtime
    // ------------------------------------------------------------------------
    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();

    const [existingEmail, existingMobile, existingBar, existingCop] = await Promise.all([
      adminClient.from("users").select("id").ilike("email", fields.email).maybeSingle(),
      adminClient
        .from("users")
        .select("id")
        .eq("mobile_number", fields.mobileNumber)
        .maybeSingle(),
      adminClient
        .from("lawyer_profiles")
        .select("id")
        .eq("bar_enrollment_number", fields.barEnrollmentNumber)
        .maybeSingle(),
      adminClient
        .from("lawyer_profiles")
        .select("id")
        .eq("cop_number", fields.copNumber)
        .maybeSingle(),
    ]);

    if (existingEmail.data) {
      return NextResponse.json(
        { error: "An account with this email address already exists." },
        { status: 409 }
      );
    }
    if (existingMobile.data) {
      return NextResponse.json(
        { error: "An account with this mobile number already exists." },
        { status: 409 }
      );
    }
    if (existingBar.data) {
      return NextResponse.json(
        {
          error: `Bar Enrollment Number ${fields.barEnrollmentNumber} is already registered in the Registry.`,
        },
        { status: 409 }
      );
    }
    if (existingCop.data) {
      return NextResponse.json(
        { error: `AIBE / COP Number ${fields.copNumber} is already registered.` },
        { status: 409 }
      );
    }

    const { data: authCreated, error: authCreateErr } =
      await adminClient.auth.admin.createUser({
        email: fields.email,
        password: fields.password,
        email_confirm: true,
        user_metadata: {
          full_name: fields.fullName,
          role: "lawyer",
        },
      });

    if (authCreateErr || !authCreated.user) {
      return NextResponse.json(
        { error: authCreateErr?.message ?? "Failed to create authentication account." },
        { status: 409 }
      );
    }

    createdAuthUserId = authCreated.user.id;

    const barStoragePath = buildPrivateStoragePath(
      createdAuthUserId,
      "bar_certificate",
      validatedBarDoc.extension
    );
    const govtStoragePath = buildPrivateStoragePath(
      createdAuthUserId,
      "govt_id",
      validatedGovtDoc.extension
    );

    const { error: barUploadErr } = await adminClient.storage
      .from(storageBucket)
      .upload(barStoragePath, validatedBarDoc.buffer, {
        contentType: validatedBarDoc.mimeType,
        upsert: false,
      });

    if (barUploadErr) {
      await rollbackCloud();
      return NextResponse.json(
        { error: `Failed to store Bar Council document securely: ${barUploadErr.message}` },
        { status: 500 }
      );
    }
    uploadedPaths.push(barStoragePath);

    const { error: govtUploadErr } = await adminClient.storage
      .from(storageBucket)
      .upload(govtStoragePath, validatedGovtDoc.buffer, {
        contentType: validatedGovtDoc.mimeType,
        upsert: false,
      });

    if (govtUploadErr) {
      await rollbackCloud();
      return NextResponse.json(
        { error: `Failed to store Government ID securely: ${govtUploadErr.message}` },
        { status: 500 }
      );
    }
    uploadedPaths.push(govtStoragePath);

    const { error: userInsertErr } = await adminClient.from("users").insert({
      id: createdAuthUserId,
      full_name: fields.fullName,
      email: fields.email,
      mobile_number: fields.mobileNumber,
      role: "lawyer",
      email_verified: true,
      mobile_verified: true,
    });

    if (userInsertErr) {
      await rollbackCloud();
      return NextResponse.json(
        { error: "Account registration conflict detected. Please verify unique contact fields." },
        { status: 409 }
      );
    }

    const { data: insertedProfile, error: profileInsertErr } = await adminClient
      .from("lawyer_profiles")
      .insert({
        user_id: createdAuthUserId,
        state_bar_council: fields.stateBarCouncil,
        bar_enrollment_number: fields.barEnrollmentNumber,
        cop_number: fields.copNumber,
        year_of_enrollment: fields.yearOfEnrollment,
        verification_status: "pending",
      })
      .select("id")
      .single();

    if (profileInsertErr || !insertedProfile) {
      await rollbackCloud();
      return NextResponse.json(
        {
          error:
            profileInsertErr?.code === "23505"
              ? "Bar Enrollment Number or COP Number is already registered."
              : "Failed to persist Bar Council profile.",
        },
        { status: profileInsertErr?.code === "23505" ? 409 : 500 }
      );
    }

    const { error: docsInsertErr } = await adminClient.from("lawyer_documents").insert([
      {
        lawyer_profile_id: insertedProfile.id,
        user_id: createdAuthUserId,
        document_type: "bar_certificate",
        storage_bucket: storageBucket,
        storage_path: barStoragePath,
        original_filename: validatedBarDoc.sanitizedOriginalName,
        mime_type: validatedBarDoc.mimeType,
        file_size_bytes: validatedBarDoc.sizeBytes,
        sha256_checksum: validatedBarDoc.sha256Checksum,
        is_current: true,
      },
      {
        lawyer_profile_id: insertedProfile.id,
        user_id: createdAuthUserId,
        document_type: "govt_id",
        storage_bucket: storageBucket,
        storage_path: govtStoragePath,
        original_filename: validatedGovtDoc.sanitizedOriginalName,
        mime_type: validatedGovtDoc.mimeType,
        file_size_bytes: validatedGovtDoc.sizeBytes,
        sha256_checksum: validatedGovtDoc.sha256Checksum,
        is_current: true,
      },
    ]);

    if (docsInsertErr) {
      await rollbackCloud();
      return NextResponse.json(
        { error: "Failed to record verification document metadata." },
        { status: 500 }
      );
    }

    const serverClient = await createSupabaseServerClient();
    await serverClient.auth.signInWithPassword({
      email: fields.email,
      password: fields.password,
    });

    return NextResponse.json(
      {
        status: "pending",
        redirectTo: "/verification-pending",
        barEnrollmentNumber: fields.barEnrollmentNumber,
      },
      { status: 201 }
    );
  } catch (err) {
    await rollbackCloud();
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Registration failed unexpectedly." },
      { status: 500 }
    );
  }
}
