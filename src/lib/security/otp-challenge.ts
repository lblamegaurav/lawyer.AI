import { sealJson, unsealJson } from "@/lib/security/crypto";

export const OTP_COOLDOWN_SECONDS = 60;
export const OTP_TTL_MINUTES = 10;

export interface SealedOtpChallengeCookie {
  channel: "email" | "sms";
  purpose: "registration" | "login_2fa";
  target: string;
  otpHash: string;
  resendAvailableAtMs: number;
  expiresAtMs: number;
}

/** Cookie name scoped by OTP purpose and channel so email and SMS challenges do not collide. */
export function getOtpChallengeCookieName(
  purpose: "registration" | "login_2fa",
  channel: "email" | "sms"
): string {
  return `otp_challenge_${purpose}_${channel}`;
}

export function sealOtpChallengeCookie(
  payload: SealedOtpChallengeCookie,
  secret: string
): string {
  return sealJson(payload, secret);
}

/** Unseals and verifies channel/purpose/target binding for an encrypted OTP challenge cookie. */
export function unsealOtpChallengeCookie(
  rawValue: string | undefined | null,
  expected: {
    channel: "email" | "sms";
    purpose: "registration" | "login_2fa";
    target: string;
  },
  secret: string
): SealedOtpChallengeCookie | null {
  if (!rawValue) return null;
  const parsed = unsealJson<SealedOtpChallengeCookie>(rawValue, secret);
  if (!parsed) return null;
  if (
    parsed.channel !== expected.channel ||
    parsed.purpose !== expected.purpose ||
    parsed.target !== expected.target
  ) {
    return null;
  }
  return parsed;
}
