import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getGoogleOAuthEnv,
  isGoogleOAuthConfigured,
  isSecureRequest,
} from "@/lib/env";
import { constantTimeEqual } from "@/lib/security/crypto";
import {
  LOCAL_USER_SESSION_COOKIE,
  mutateLocalDb,
  signLocalClientUserJwt,
} from "@/lib/local-store/db";
import { GOOGLE_OAUTH_STATE_COOKIE } from "@/app/api/auth/user/google/start/route";

function getRequestOrigin(request: NextRequest): string {
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host");
  const proto = isSecureRequest(request) ? "https" : "http";
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);
  if (!isGoogleOAuthConfigured()) {
    return NextResponse.redirect(new URL("/user/login?error=oauth_not_configured", origin));
  }

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const expectedState = request.cookies.get(GOOGLE_OAUTH_STATE_COOKIE)?.value;

  if (!code || !state || !expectedState || !constantTimeEqual(state, expectedState)) {
    return NextResponse.redirect(new URL("/user/login?error=invalid_oauth_state", origin));
  }

  try {
    const { clientId, clientSecret } = getGoogleOAuthEnv();
    const redirectUri = `${origin}/api/auth/user/google/callback`;

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(new URL("/user/login?error=token_exchange_failed", origin));
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(new URL("/user/login?error=missing_access_token", origin));
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      return NextResponse.redirect(new URL("/user/login?error=userinfo_failed", origin));
    }

    const profile = (await userInfoRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.email || profile.email_verified === false) {
      return NextResponse.redirect(new URL("/user/login?error=unverified_google_email", origin));
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const fullName = profile.name?.trim() || null;
    const avatarUrl = profile.picture?.trim() || null;

    const userRecord = await mutateLocalDb((db) => {
      let existing = db.client_users.find(
        (u) => u.email.toLowerCase() === normalizedEmail
      );
      if (!existing) {
        existing = {
          id: crypto.randomUUID(),
          email: normalizedEmail,
          full_name: fullName,
          avatar_url: avatarUrl,
          provider: "google",
          created_at: new Date().toISOString(),
        };
        db.client_users.push(existing);
      } else {
        existing.full_name = fullName ?? existing.full_name;
        existing.avatar_url = avatarUrl ?? existing.avatar_url;
      }
      return existing;
    });

    const jwt = await signLocalClientUserJwt({
      userId: userRecord.id,
      email: userRecord.email,
      fullName: userRecord.full_name,
      avatarUrl: userRecord.avatar_url,
    });

    const response = NextResponse.redirect(new URL("/user", origin));
    response.cookies.delete(GOOGLE_OAUTH_STATE_COOKIE);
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
  } catch {
    return NextResponse.redirect(new URL("/user/login?error=google_signin_failed", origin));
  }
}
