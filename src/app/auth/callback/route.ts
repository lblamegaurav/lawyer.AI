import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSecureRequest, isSupabaseConfigured } from "@/lib/env";

function getSafeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/admin")) {
    return "/user";
  }
  return raw;
}

export async function GET(request: NextRequest) {
  const host =
    request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    request.headers.get("host");
  const proto = isSecureRequest(request) ? "https" : "http";
  const origin = host ? `${proto}://${host}` : new URL(request.url).origin;

  const code = request.nextUrl.searchParams.get("code");
  const nextPath = getSafeNextPath(request.nextUrl.searchParams.get("next"));

  if (!isSupabaseConfigured() || !code) {
    return NextResponse.redirect(new URL("/user/login?error=oauth_callback_invalid", origin));
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(new URL("/user/login?error=oauth_exchange_failed", origin));
  }

  const adminClient = createSupabaseAdminClient();
  const { data: lawyerProfile } = await adminClient
    .from("lawyer_profiles")
    .select("verification_status")
    .eq("user_id", data.user.id)
    .maybeSingle();

  if (lawyerProfile) {
    return NextResponse.redirect(new URL("/dashboard", origin));
  }

  if (data.user.email) {
    await adminClient
      .from("client_users")
      .upsert(
        {
          id: data.user.id,
          email: data.user.email.toLowerCase(),
          full_name:
            typeof data.user.user_metadata?.full_name === "string"
              ? data.user.user_metadata.full_name
              : typeof data.user.user_metadata?.name === "string"
              ? data.user.user_metadata.name
              : null,
          avatar_url:
            typeof data.user.user_metadata?.avatar_url === "string"
              ? data.user.user_metadata.avatar_url
              : typeof data.user.user_metadata?.picture === "string"
              ? data.user.user_metadata.picture
              : null,
          provider: "google",
        },
        { onConflict: "id" }
      )
      .then(() => {}, () => {});
  }

  return NextResponse.redirect(new URL(nextPath, origin));
}
