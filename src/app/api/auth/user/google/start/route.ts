import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getGoogleOAuthEnv,
  isGoogleOAuthConfigured,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const GOOGLE_OAUTH_STATE_COOKIE = "lexverify_google_oauth_state";

function getRequestOrigin(request: NextRequest): string {
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host");
  const proto = isSecureRequest(request) ? "https" : "http";
  return host ? `${proto}://${host}` : new URL(request.url).origin;
}

export async function GET(request: NextRequest) {
  const origin = getRequestOrigin(request);

  // 1. Direct Google OAuth 2.0 Authenticator (accounts.google.com)
  if (isGoogleOAuthConfigured()) {
    const { clientId } = getGoogleOAuthEnv();
    const state = crypto.randomBytes(24).toString("base64url");
    const redirectUri = `${origin}/api/auth/user/google/callback`;

    const googleUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    googleUrl.searchParams.set("client_id", clientId);
    googleUrl.searchParams.set("redirect_uri", redirectUri);
    googleUrl.searchParams.set("response_type", "code");
    googleUrl.searchParams.set("scope", "openid email profile");
    googleUrl.searchParams.set("state", state);
    googleUrl.searchParams.set("prompt", "select_account");
    googleUrl.searchParams.set("access_type", "online");

    const response = NextResponse.redirect(googleUrl.toString());
    response.cookies.set({
      name: GOOGLE_OAUTH_STATE_COOKIE,
      value: state,
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  }

  // 2. Supabase Google OAuth Provider -> redirects to accounts.google.com
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${origin}/auth/callback?next=/user`,
        queryParams: {
          prompt: "select_account",
        },
      },
    });

    if (error || !data.url) {
      return NextResponse.redirect(
        new URL("/user/login?error=google_oauth_unavailable", origin)
      );
    }

    return NextResponse.redirect(data.url);
  }

  return NextResponse.redirect(
    new URL("/user/login?error=google_oauth_unconfigured", origin)
  );
}
