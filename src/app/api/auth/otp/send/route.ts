import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { otpSendSchema } from "@/lib/validation/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getOtpSigningSecret, isSupabaseConfigured } from "@/lib/env";
import { generateNumericOtp, hashOtpCode } from "@/lib/security/crypto";
import { dispatchOtpCode } from "@/lib/notifications/dispatcher";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";

const OTP_COOLDOWN_SECONDS = 60;
const OTP_TTL_MINUTES = 10;

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = otpSendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid OTP request." },
        { status: 400 }
      );
    }

    const { channel, purpose, target } = parsed.data;
    const secret = getOtpSigningSecret();
    const useCloud = isSupabaseConfigured();

    if (!useCloud) {
      const db = await readLocalDb();

      if (purpose === "registration") {
        const duplicate =
          channel === "email"
            ? db.users.some((u) => u.email.toLowerCase() === target.toLowerCase())
            : db.users.some((u) => u.mobile_number === target);

        if (duplicate) {
          return NextResponse.json(
            {
              error: `This ${
                channel === "email" ? "email address" : "mobile number"
              } is already registered. Please sign in instead.`,
            },
            { status: 409 }
          );
        }
      }

      const recentOtp = [...db.otp_verifications]
        .reverse()
        .find(
          (o) => o.channel === channel && o.purpose === purpose && o.target === target
        );

      if (recentOtp?.resend_available_at) {
        const remainingMs = Date.parse(recentOtp.resend_available_at) - Date.now();
        if (remainingMs > 0) {
          const retryAfterSeconds = Math.ceil(remainingMs / 1000);
          return NextResponse.json(
            {
              error: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
              retryAfterSeconds,
            },
            { status: 429 }
          );
        }
      }

      const code = generateNumericOtp();
      const otpHash = hashOtpCode({ channel, purpose, target, code, secret });
      const now = Date.now();
      const otpId = crypto.randomUUID();

      await mutateLocalDb((draft) => {
        draft.otp_verifications.push({
          id: otpId,
          channel,
          purpose,
          target,
          otp_hash: otpHash,
          attempts: 0,
          max_attempts: 5,
          resend_available_at: new Date(now + OTP_COOLDOWN_SECONDS * 1000).toISOString(),
          expires_at: new Date(now + OTP_TTL_MINUTES * 60 * 1000).toISOString(),
          verified_at: null,
          created_at: new Date(now).toISOString(),
        });
      });

      try {
        const dispatch = await dispatchOtpCode({ channel, target, code, purpose });
        return NextResponse.json({
          message:
            dispatch.deliveredVia === "local_preview"
              ? `6-digit OTP generated (local preview — configure SMTP/Twilio in .env.local for live delivery).`
              : `6-digit OTP dispatched via ${channel === "email" ? "email" : "SMS"}.`,
          cooldownSeconds: OTP_COOLDOWN_SECONDS,
          expiresInSeconds: OTP_TTL_MINUTES * 60,
          devOtpCode: dispatch.devOtpCode,
        });
      } catch (dispatchErr) {
        await mutateLocalDb((draft) => {
          draft.otp_verifications = draft.otp_verifications.filter((o) => o.id !== otpId);
        });
        return NextResponse.json(
          {
            error:
              dispatchErr instanceof Error
                ? dispatchErr.message
                : "Failed to dispatch verification code.",
          },
          { status: 502 }
        );
      }
    }

    const adminClient = createSupabaseAdminClient();

    if (purpose === "registration") {
      if (channel === "email") {
        const { data: existingEmail } = await adminClient
          .from("users")
          .select("id")
          .ilike("email", target)
          .maybeSingle();
        if (existingEmail) {
          return NextResponse.json(
            { error: "This email address is already registered. Please sign in instead." },
            { status: 409 }
          );
        }
      } else {
        const { data: existingMobile } = await adminClient
          .from("users")
          .select("id")
          .eq("mobile_number", target)
          .maybeSingle();
        if (existingMobile) {
          return NextResponse.json(
            { error: "This mobile number is already registered. Please sign in instead." },
            { status: 409 }
          );
        }
      }
    }

    const { data: recentOtp } = await adminClient
      .from("otp_verifications")
      .select("id, resend_available_at")
      .eq("channel", channel)
      .eq("purpose", purpose)
      .eq("target", target)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (recentOtp?.resend_available_at) {
      const remainingMs = Date.parse(recentOtp.resend_available_at) - Date.now();
      if (remainingMs > 0) {
        const retryAfterSeconds = Math.ceil(remainingMs / 1000);
        return NextResponse.json(
          {
            error: `Please wait ${retryAfterSeconds}s before requesting another verification code.`,
            retryAfterSeconds,
          },
          { status: 429 }
        );
      }
    }

    const code = generateNumericOtp();
    const otpHash = hashOtpCode({ channel, purpose, target, code, secret });
    const now = Date.now();
    const resendAvailableAt = new Date(now + OTP_COOLDOWN_SECONDS * 1000).toISOString();
    const expiresAt = new Date(now + OTP_TTL_MINUTES * 60 * 1000).toISOString();

    const { data: inserted, error: insertError } = await adminClient
      .from("otp_verifications")
      .insert({
        channel,
        purpose,
        target,
        otp_hash: otpHash,
        resend_available_at: resendAvailableAt,
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (insertError || !inserted) {
      return NextResponse.json(
        { error: "Unable to create OTP challenge. Verify database schema configuration." },
        { status: 500 }
      );
    }

    try {
      const dispatch = await dispatchOtpCode({ channel, target, code, purpose });
      return NextResponse.json({
        message:
          dispatch.deliveredVia === "local_preview"
            ? "6-digit OTP generated (local preview — configure SMTP/Twilio in .env.local for live delivery)."
            : `6-digit OTP dispatched via ${channel === "email" ? "email" : "SMS"}.`,
        cooldownSeconds: OTP_COOLDOWN_SECONDS,
        expiresInSeconds: OTP_TTL_MINUTES * 60,
        devOtpCode: dispatch.devOtpCode,
      });
    } catch (dispatchErr) {
      await adminClient.from("otp_verifications").delete().eq("id", inserted.id);
      return NextResponse.json(
        {
          error:
            dispatchErr instanceof Error
              ? dispatchErr.message
              : "Failed to dispatch verification code via cloud provider.",
        },
        { status: 502 }
      );
    }
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send verification code." },
      { status: 500 }
    );
  }
}
