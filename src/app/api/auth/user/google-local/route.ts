import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  isDevOtpPreviewEnabled,
  isGoogleOAuthConfigured,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  LOCAL_USER_SESSION_COOKIE,
  mutateLocalDb,
  signLocalClientUserJwt,
} from "@/lib/local-store/db";

const localGoogleLoginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email("Enter a valid Google email address.")
    .max(254),
  fullName: z.string().trim().max(120).optional(),
});

export async function POST(request: Request) {
  if (isSupabaseConfigured() || isGoogleOAuthConfigured() || !isDevOtpPreviewEnabled()) {
    return NextResponse.json(
      { error: "Use Google OAuth sign-in when cloud OAuth is configured." },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = localGoogleLoginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Enter a valid Google ID." },
      { status: 400 }
    );
  }

  const normalizedEmail = parsed.data.email;
  const derivedName =
    parsed.data.fullName?.trim() ||
    normalizedEmail
      .split("@")[0]
      .replace(/[._-]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());

  const userRecord = await mutateLocalDb((db) => {
    let existing = db.client_users.find(
      (u) => u.email.toLowerCase() === normalizedEmail
    );
    if (!existing) {
      existing = {
        id: crypto.randomUUID(),
        email: normalizedEmail,
        full_name: derivedName,
        avatar_url: null,
        provider: "google",
        created_at: new Date().toISOString(),
      };
      db.client_users.push(existing);
    } else if (parsed.data.fullName?.trim()) {
      existing.full_name = parsed.data.fullName.trim();
    }
    return existing;
  });

  const jwt = await signLocalClientUserJwt({
    userId: userRecord.id,
    email: userRecord.email,
    fullName: userRecord.full_name,
    avatarUrl: userRecord.avatar_url,
  });

  const response = NextResponse.json({
    authenticated: true,
    redirectTo: "/user",
  });
  response.cookies.set({
    name: LOCAL_USER_SESSION_COOKIE,
    value: jwt,
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  return response;
}
