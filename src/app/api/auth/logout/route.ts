import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import { LOGIN_CHALLENGE_COOKIE } from "@/app/api/auth/login/route";
import {
  LOCAL_LAWYER_SESSION_COOKIE,
  LOCAL_USER_SESSION_COOKIE,
} from "@/lib/local-store/db";
import { clearLawyerContextCookie } from "@/lib/local-store/browser-sync";

export async function POST() {
  try {
    if (isSupabaseConfigured()) {
      const serverClient = await createSupabaseServerClient();
      await serverClient.auth.signOut();
    }
    const response = NextResponse.json({ success: true });
    response.cookies.delete(LOGIN_CHALLENGE_COOKIE);
    response.cookies.delete(LOCAL_LAWYER_SESSION_COOKIE);
    response.cookies.delete(LOCAL_USER_SESSION_COOKIE);
    clearLawyerContextCookie(response);
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to sign out." },
      { status: 500 }
    );
  }
}
