import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { otpVerifySchema } from "@/lib/validation/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getOtpSigningSecret, isSupabaseConfigured } from "@/lib/env";
import {
  constantTimeEqual,
  createOtpVerificationToken,
  hashOtpCode,
} from "@/lib/security/crypto";
import {
  getOtpChallengeCookieName,
  unsealOtpChallengeCookie,
} from "@/lib/security/otp-challenge";
import { mutateLocalDb } from "@/lib/local-store/db";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = otpVerifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid OTP verification input." },
        { status: 400 }
      );
    }

    const { channel, purpose, target, code } = parsed.data;
    const secret = getOtpSigningSecret();

    if (!isSupabaseConfigured()) {
      const cookieStore = await cookies();
      const challengeCookieName = getOtpChallengeCookieName(purpose, channel);
      const sealedChallenge = unsealOtpChallengeCookie(
        cookieStore.get(challengeCookieName)?.value,
        { channel, purpose, target },
        secret
      );
      const candidateHash = hashOtpCode({ channel, purpose, target, code, secret });

      const result = await mutateLocalDb((db) => {
        const challenge = [...db.otp_verifications]
          .reverse()
          .find(
            (o) =>
              o.channel === channel &&
              o.purpose === purpose &&
              o.target === target &&
              o.verified_at === null
          );

        const useSealedFallback =
          sealedChallenge !== null &&
          (!challenge ||
            sealedChallenge.expiresAtMs > Date.parse(challenge.expires_at) + 1000);

        if (useSealedFallback) {
          if (sealedChallenge.expiresAtMs <= Date.now()) {
            return {
              status: 400,
              error: "Verification code expired. Please request a new OTP.",
            };
          }
          if (!constantTimeEqual(candidateHash, sealedChallenge.otpHash)) {
            return {
              status: 400,
              error: "Invalid 6-digit OTP code. Please verify and try again.",
            };
          }
          return { status: 200, error: null };
        }

        if (!challenge) {
          return {
            status: 400,
            error: "No active verification challenge found. Request a fresh 6-digit OTP.",
          };
        }
        if (Date.parse(challenge.expires_at) <= Date.now()) {
          return {
            status: 400,
            error: "Verification code expired. Please request a new OTP.",
          };
        }
        if (challenge.attempts >= challenge.max_attempts) {
          return {
            status: 429,
            error: "Maximum OTP verification attempts exceeded. Request a new code.",
          };
        }

        if (!constantTimeEqual(candidateHash, challenge.otp_hash)) {
          challenge.attempts += 1;
          const remaining = Math.max(0, challenge.max_attempts - challenge.attempts);
          return {
            status: 400,
            error: `Invalid 6-digit OTP code. ${remaining} attempt(s) remaining.`,
          };
        }

        challenge.verified_at = new Date().toISOString();
        return { status: 200, error: null };
      });

      if (result.error) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }

      const verificationToken = createOtpVerificationToken(
        { channel, purpose, target },
        secret,
        30 * 60
      );
      const response = NextResponse.json({ verified: true, verificationToken });
      response.cookies.delete(challengeCookieName);
      return response;
    }

    const adminClient = createSupabaseAdminClient();
    const { data: challenge, error } = await adminClient
      .from("otp_verifications")
      .select("id, otp_hash, attempts, max_attempts, expires_at, verified_at")
      .eq("channel", channel)
      .eq("purpose", purpose)
      .eq("target", target)
      .is("verified_at", null)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error || !challenge) {
      return NextResponse.json(
        { error: "No active verification challenge found. Request a fresh 6-digit OTP." },
        { status: 400 }
      );
    }

    if (Date.parse(challenge.expires_at) <= Date.now()) {
      return NextResponse.json(
        { error: "Verification code expired. Please request a new OTP." },
        { status: 400 }
      );
    }

    if (challenge.attempts >= challenge.max_attempts) {
      return NextResponse.json(
        { error: "Maximum OTP verification attempts exceeded. Request a new code." },
        { status: 429 }
      );
    }

    const candidateHash = hashOtpCode({ channel, purpose, target, code, secret });
    const matches = constantTimeEqual(candidateHash, challenge.otp_hash);

    if (!matches) {
      await adminClient
        .from("otp_verifications")
        .update({ attempts: challenge.attempts + 1 })
        .eq("id", challenge.id);
      const remaining = Math.max(0, challenge.max_attempts - (challenge.attempts + 1));
      return NextResponse.json(
        { error: `Invalid 6-digit OTP code. ${remaining} attempt(s) remaining.` },
        { status: 400 }
      );
    }

    await adminClient
      .from("otp_verifications")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", challenge.id);

    const verificationToken = createOtpVerificationToken(
      { channel, purpose, target },
      secret,
      30 * 60
    );

    return NextResponse.json({
      verified: true,
      verificationToken,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to verify OTP code." },
      { status: 500 }
    );
  }
}
