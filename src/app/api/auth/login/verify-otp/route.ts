import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { loginVerifyOtpSchema } from "@/lib/validation/auth";
import {
  getOtpSigningSecret,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import { constantTimeEqual, hashOtpCode, unsealJson } from "@/lib/security/crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  getStatusRedirectPath,
  type VerificationStatus,
} from "@/lib/auth/lawyer-session";
import {
  LOGIN_CHALLENGE_COOKIE,
  type PendingLoginChallenge,
} from "@/app/api/auth/login/route";
import {
  LOCAL_LAWYER_SESSION_COOKIE,
  mutateLocalDb,
  readLocalDb,
  signLocalLawyerSessionJwt,
} from "@/lib/local-store/db";
import {
  refreshLawyerSyncCookies,
  syncLocalDbFromBrowserCookies,
} from "@/lib/local-store/browser-sync";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = loginVerifyOtpSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a valid 6-digit OTP." },
        { status: 400 }
      );
    }

    const cookieStore = await cookies();
    const rawChallenge = cookieStore.get(LOGIN_CHALLENGE_COOKIE)?.value;
    if (!rawChallenge) {
      return NextResponse.json(
        { error: "Sign-in OTP challenge expired. Please sign in again." },
        { status: 401 }
      );
    }

    const secret = getOtpSigningSecret();
    const challenge = unsealJson<PendingLoginChallenge>(rawChallenge, secret);
    if (!challenge || challenge.exp <= Math.floor(Date.now() / 1000)) {
      return NextResponse.json(
        { error: "Sign-in OTP challenge expired. Please sign in again." },
        { status: 401 }
      );
    }

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies(challenge.userId);
      const candidateHash = hashOtpCode({
        channel: challenge.channel,
        purpose: "login_2fa",
        target: challenge.target,
        code: parsed.data.code,
        secret,
      });

      const verifyResult = await mutateLocalDb((db) => {
        const otpRow = [...db.otp_verifications]
          .reverse()
          .find(
            (o) =>
              o.channel === challenge.channel &&
              o.purpose === "login_2fa" &&
              o.target === challenge.target &&
              o.verified_at === null
          );

        if (!otpRow && challenge.otpHash) {
          if (!constantTimeEqual(candidateHash, challenge.otpHash)) {
            return {
              statusCode: 400,
              error: "Incorrect 6-digit verification code.",
              verificationStatus: "pending" as VerificationStatus,
            };
          }
          const prof = db.lawyer_profiles.find((p) => p.user_id === challenge.userId);
          return {
            statusCode: 200,
            error: null,
            verificationStatus: (prof?.verification_status ??
              challenge.verificationStatus ??
              "pending") as VerificationStatus,
          };
        }

        if (!otpRow || Date.parse(otpRow.expires_at) <= Date.now()) {
          return {
            statusCode: 400,
            error: "Verification code expired. Please sign in again.",
            verificationStatus: "pending" as VerificationStatus,
          };
        }
        if (otpRow.attempts >= otpRow.max_attempts) {
          return {
            statusCode: 429,
            error: "Maximum OTP attempts exceeded. Please sign in again.",
            verificationStatus: "pending" as VerificationStatus,
          };
        }

        if (!constantTimeEqual(candidateHash, otpRow.otp_hash)) {
          otpRow.attempts += 1;
          return {
            statusCode: 400,
            error: "Incorrect 6-digit verification code.",
            verificationStatus: "pending" as VerificationStatus,
          };
        }

        otpRow.verified_at = new Date().toISOString();
        const prof = db.lawyer_profiles.find((p) => p.user_id === challenge.userId);
        return {
          statusCode: 200,
          error: null,
          verificationStatus: (prof?.verification_status ?? "pending") as VerificationStatus,
        };
      });

      if (verifyResult.error) {
        return NextResponse.json(
          { error: verifyResult.error },
          { status: verifyResult.statusCode }
        );
      }

      const latestDb = await readLocalDb();
      const sessionToken = await signLocalLawyerSessionJwt(challenge.userId);
      const response = NextResponse.json({
        status: verifyResult.verificationStatus,
        redirectTo: getStatusRedirectPath(verifyResult.verificationStatus),
      });
      response.cookies.delete(LOGIN_CHALLENGE_COOKIE);
      response.cookies.set({
        name: LOCAL_LAWYER_SESSION_COOKIE,
        value: sessionToken,
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
      await refreshLawyerSyncCookies(response, request, latestDb, challenge.userId);
      return response;
    }

    const adminClient = createSupabaseAdminClient();
    const { data: otpRow } = await adminClient
      .from("otp_verifications")
      .select("id, otp_hash, attempts, max_attempts, expires_at")
      .eq("channel", challenge.channel)
      .eq("purpose", "login_2fa")
      .eq("target", challenge.target)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!otpRow || Date.parse(otpRow.expires_at) <= Date.now()) {
      return NextResponse.json(
        { error: "Verification code expired. Please sign in again." },
        { status: 400 }
      );
    }

    if (otpRow.attempts >= otpRow.max_attempts) {
      return NextResponse.json(
        { error: "Maximum OTP attempts exceeded. Please sign in again." },
        { status: 429 }
      );
    }

    const candidateHash = hashOtpCode({
      channel: challenge.channel,
      purpose: "login_2fa",
      target: challenge.target,
      code: parsed.data.code,
      secret,
    });

    if (!constantTimeEqual(candidateHash, otpRow.otp_hash)) {
      await adminClient
        .from("otp_verifications")
        .update({ attempts: otpRow.attempts + 1 })
        .eq("id", otpRow.id);
      return NextResponse.json(
        { error: "Incorrect 6-digit verification code." },
        { status: 400 }
      );
    }

    await adminClient
      .from("otp_verifications")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", otpRow.id);

    if (!challenge.accessToken || !challenge.refreshToken) {
      return NextResponse.json(
        { error: "Session tokens missing. Please sign in again." },
        { status: 401 }
      );
    }

    const serverClient = await createSupabaseServerClient();
    const { error: sessionErr } = await serverClient.auth.setSession({
      access_token: challenge.accessToken,
      refresh_token: challenge.refreshToken,
    });

    if (sessionErr) {
      return NextResponse.json(
        { error: "Session activation failed. Please sign in again." },
        { status: 401 }
      );
    }

    const { data: profile } = await adminClient
      .from("lawyer_profiles")
      .select("verification_status")
      .eq("user_id", challenge.userId)
      .single();

    const status = (profile?.verification_status ?? "pending") as VerificationStatus;
    const response = NextResponse.json({
      status,
      redirectTo: getStatusRedirectPath(status),
    });

    response.cookies.delete(LOGIN_CHALLENGE_COOKIE);
    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "OTP login verification failed." },
      { status: 500 }
    );
  }
}
