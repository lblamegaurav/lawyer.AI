import { NextResponse } from "next/server";
import { getAuthenticatedLawyerContext } from "@/lib/auth/lawyer-session";
import { getServiceSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import {
  buildPrivateStoragePath,
  validateUploadedAvatar,
} from "@/lib/security/file-validation";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  mutateLocalDb,
  readVaultFile,
  removeVaultFiles,
  writeVaultFile,
} from "@/lib/local-store/db";

function mimeFromPath(storagePath: string): string {
  return storagePath.endsWith(".png") ? "image/png" : "image/jpeg";
}

export async function GET() {
  const context = await getAuthenticatedLawyerContext();
  if (!context) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const storagePath = context.profile.avatar_storage_path;
  if (!storagePath) {
    return NextResponse.json({ error: "No profile photo uploaded." }, { status: 404 });
  }

  try {
    if (!isSupabaseConfigured()) {
      const buffer = await readVaultFile(storagePath);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type": mimeFromPath(storagePath),
          "Cache-Control": "no-store, max-age=0",
        },
      });
    }

    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();
    const { data, error } = await adminClient.storage
      .from(storageBucket)
      .download(storagePath);

    if (error || !data) {
      return NextResponse.json({ error: "Avatar unavailable." }, { status: 404 });
    }

    const buffer = Buffer.from(await data.arrayBuffer());
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": mimeFromPath(storagePath),
        "Cache-Control": "no-store, max-age=0",
      },
    });
  } catch {
    return NextResponse.json({ error: "Avatar unavailable." }, { status: 404 });
  }
}

export async function POST(request: Request) {
  const context = await getAuthenticatedLawyerContext();
  if (!context) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  if (context.profile.verification_status !== "active") {
    return NextResponse.json(
      { error: "Profile photo can only be updated once verification is active." },
      { status: 403 }
    );
  }

  try {
    const formData = await request.formData();
    const avatarFile = formData.get("avatar") as File | null;
    const validated = await validateUploadedAvatar(avatarFile);
    const newStoragePath = buildPrivateStoragePath(
      context.user.id,
      "avatar",
      validated.extension
    );
    const previousPath = context.profile.avatar_storage_path;

    if (!isSupabaseConfigured()) {
      await writeVaultFile(newStoragePath, validated.buffer);

      await mutateLocalDb((db) => {
        const profile = db.lawyer_profiles.find(
          (p) => p.id === context.profile.id
        );
        if (profile) {
          profile.avatar_storage_path = newStoragePath;
          profile.updated_at = new Date().toISOString();
        }
      });

      if (previousPath) {
        await removeVaultFiles([previousPath]);
      }

      return NextResponse.json({
        avatarPath: newStoragePath,
        avatarUrl: `/api/lawyer/avatar?v=${Date.now()}`,
      });
    }

    const adminClient = createSupabaseAdminClient();
    const { storageBucket } = getServiceSupabaseEnv();

    const { error: uploadErr } = await adminClient.storage
      .from(storageBucket)
      .upload(newStoragePath, validated.buffer, {
        contentType: validated.mimeType,
        upsert: false,
      });

    if (uploadErr) {
      return NextResponse.json(
        { error: `Failed to store profile photo: ${uploadErr.message}` },
        { status: 500 }
      );
    }

    const { error: updateErr } = await adminClient
      .from("lawyer_profiles")
      .update({ avatar_storage_path: newStoragePath })
      .eq("id", context.profile.id);

    if (updateErr) {
      await adminClient.storage.from(storageBucket).remove([newStoragePath]).catch(() => {});
      return NextResponse.json(
        { error: "Failed to attach profile photo." },
        { status: 500 }
      );
    }

    if (previousPath) {
      await adminClient.storage.from(storageBucket).remove([previousPath]).catch(() => {});
    }

    return NextResponse.json({
      avatarPath: newStoragePath,
      avatarUrl: `/api/lawyer/avatar?v=${Date.now()}`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid profile photo." },
      { status: 400 }
    );
  }
}
