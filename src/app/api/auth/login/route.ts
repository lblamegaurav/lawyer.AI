import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  BAR_ENROLLMENT_REGEX,
  INDIAN_MOBILE_REGEX,
  lawyerLoginSchema,
  normalizeBarEnrollmentNumber,
  normalizeEmail,
  normalizeIndianMobile,
} from "@/lib/validation/auth";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  createEphemeralSupabaseClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import {
  getOtpSigningSecret,
  isSecureRequest,
  isSupabaseConfigured,
} from "@/lib/env";
import {
  generateNumericOtp,
  hashOtpCode,
  sealJson,
  verifyScryptPassword,
} from "@/lib/security/crypto";
import { dispatchOtpCode } from "@/lib/notifications/dispatcher";
import {
  getStatusRedirectPath,
  type VerificationStatus,
} from "@/lib/auth/lawyer-session";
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

export const LOGIN_CHALLENGE_COOKIE = "pending_login_challenge";

export interface PendingLoginChallenge {
  userId: string;
  email: string;
  channel: "email" | "sms";
  target: string;
  otpHash?: string;
  verificationStatus?: VerificationStatus;
  accessToken?: string;
  refreshToken?: string;
  exp: number;
}

function maskTarget(channel: "email" | "sms", target: string): string {
  if (channel === "email") {
    const [local, domain] = target.split("@");
    const prefix = local ? local.slice(0, 2) : "**";
    return `${prefix}***@${domain ?? "***"}`;
  }
  return `+91••••••${target.slice(-4)}`;
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = lawyerLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid login credentials." },
        { status: 400 }
      );
    }

    const { identifier, password, useOtpChallenge, otpChannel } = parsed.data;
    const useCloud = isSupabaseConfigured();

    let resolvedUser: {
      id: string;
      email: string;
      mobile_number: string;
      password_hash?: string;
      verification_status: VerificationStatus;
    } | null = null;

    if (!useCloud) {
      await syncLocalDbFromBrowserCookies();
      const db = await readLocalDb();
      let matchedUser = null as (typeof db.users)[number] | null;

      if (identifier.includes("@")) {
        const normalizedEmail = normalizeEmail(identifier);
        matchedUser =
          db.users.find((u) => u.email.toLowerCase() === normalizedEmail) ?? null;
      } else {
        const candidateBar = normalizeBarEnrollmentNumber(identifier);
        if (BAR_ENROLLMENT_REGEX.test(candidateBar)) {
          const p = db.lawyer_profiles.find(
            (prof) => prof.bar_enrollment_number === candidateBar
          );
          if (p) {
            matchedUser = db.users.find((u) => u.id === p.user_id) ?? null;
          }
        } else {
          const candidateMobile = normalizeIndianMobile(identifier);
          if (INDIAN_MOBILE_REGEX.test(candidateMobile)) {
            matchedUser =
              db.users.find((u) => u.mobile_number === candidateMobile) ?? null;
          }
        }
      }

      if (!matchedUser || !verifyScryptPassword(password, matchedUser.password_hash)) {
        return NextResponse.json(
          { error: "Invalid Bar Enrollment Number, Email/Mobile, or Password." },
          { status: 401 }
        );
      }

      const prof = db.lawyer_profiles.find((p) => p.user_id === matchedUser.id);
      if (!prof) {
        return NextResponse.json(
          { error: "Invalid Bar Enrollment Number, Email/Mobile, or Password." },
          { status: 401 }
        );
      }

      resolvedUser = {
        id: matchedUser.id,
        email: matchedUser.email,
        mobile_number: matchedUser.mobile_number,
        verification_status: prof.verification_status,
      };

      if (useOtpChallenge) {
        const secret = getOtpSigningSecret();
        const target =
          otpChannel === "sms" ? resolvedUser.mobile_number : resolvedUser.email;
        const code = generateNumericOtp();
        const otpHash = hashOtpCode({
          channel: otpChannel,
          purpose: "login_2fa",
          target,
          code,
          secret,
        });

        const now = Date.now();
        const otpId = crypto.randomUUID();
        await mutateLocalDb((draft) => {
          draft.otp_verifications.push({
            id: otpId,
            channel: otpChannel,
            purpose: "login_2fa",
            target,
            otp_hash: otpHash,
            attempts: 0,
            max_attempts: 5,
            resend_available_at: new Date(now + 60 * 1000).toISOString(),
            expires_at: new Date(now + 10 * 60 * 1000).toISOString(),
            verified_at: null,
            created_at: new Date(now).toISOString(),
          });
        });

        let dispatch;
        try {
          dispatch = await dispatchOtpCode({
            channel: otpChannel,
            target,
            code,
            purpose: "login_2fa",
          });
        } catch (dispatchErr) {
          await mutateLocalDb((draft) => {
            draft.otp_verifications = draft.otp_verifications.filter(
              (o) => o.id !== otpId
            );
          });
          return NextResponse.json(
            {
              error:
                dispatchErr instanceof Error
                  ? dispatchErr.message
                  : "Failed to deliver sign-in OTP.",
            },
            { status: 502 }
          );
        }

        const sealedChallenge = sealJson<PendingLoginChallenge>(
          {
            userId: resolvedUser.id,
            email: resolvedUser.email,
            channel: otpChannel,
            target,
            otpHash,
            verificationStatus: resolvedUser.verification_status,
            exp: Math.floor(Date.now() / 1000) + 5 * 60,
          },
          secret
        );

        const response = NextResponse.json({
          requiresOtp: true,
          channel: otpChannel,
          maskedTarget: maskTarget(otpChannel, target),
          cooldownSeconds: 60,
          devOtpCode: dispatch.devOtpCode,
        });

        response.cookies.set({
          name: LOGIN_CHALLENGE_COOKIE,
          value: sealedChallenge,
          httpOnly: true,
          secure: isSecureRequest(request),
          sameSite: "lax",
          path: "/",
          maxAge: 5 * 60,
        });

        return response;
      }

      const sessionToken = await signLocalLawyerSessionJwt(resolvedUser.id);
      const response = NextResponse.json({
        requiresOtp: false,
        status: resolvedUser.verification_status,
        redirectTo: getStatusRedirectPath(resolvedUser.verification_status),
      });
      response.cookies.set({
        name: LOCAL_LAWYER_SESSION_COOKIE,
        value: sessionToken,
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: "lax",
        path: "/",
        maxAge: 7 * 24 * 60 * 60,
      });
      await refreshLawyerSyncCookies(response, request, db, resolvedUser.id);
      return response;
    }

    // ------------------------------------------------------------------------
    // Cloud Supabase Authentication
    // ------------------------------------------------------------------------
    const adminClient = createSupabaseAdminClient();

    if (identifier.includes("@")) {
      const normalizedEmail = normalizeEmail(identifier);
      const { data: u } = await adminClient
        .from("users")
        .select("id, email, mobile_number")
        .ilike("email", normalizedEmail)
        .maybeSingle();

      if (u) {
        const { data: p } = await adminClient
          .from("lawyer_profiles")
          .select("verification_status")
          .eq("user_id", u.id)
          .maybeSingle();
        if (p) {
          resolvedUser = {
            ...u,
            verification_status: p.verification_status as VerificationStatus,
          };
        }
      }
    } else {
      const candidateBar = normalizeBarEnrollmentNumber(identifier);
      if (BAR_ENROLLMENT_REGEX.test(candidateBar)) {
        const { data: p } = await adminClient
          .from("lawyer_profiles")
          .select("user_id, verification_status")
          .eq("bar_enrollment_number", candidateBar)
          .maybeSingle();
        if (p) {
          const { data: u } = await adminClient
            .from("users")
            .select("id, email, mobile_number")
            .eq("id", p.user_id)
            .maybeSingle();
          if (u) {
            resolvedUser = {
              ...u,
              verification_status: p.verification_status as VerificationStatus,
            };
          }
        }
      } else {
        const candidateMobile = normalizeIndianMobile(identifier);
        if (INDIAN_MOBILE_REGEX.test(candidateMobile)) {
          const { data: u } = await adminClient
            .from("users")
            .select("id, email, mobile_number")
            .eq("mobile_number", candidateMobile)
            .maybeSingle();
          if (u) {
            const { data: p } = await adminClient
              .from("lawyer_profiles")
              .select("verification_status")
              .eq("user_id", u.id)
              .maybeSingle();
            if (p) {
              resolvedUser = {
                ...u,
                verification_status: p.verification_status as VerificationStatus,
              };
            }
          }
        }
      }
    }

    if (!resolvedUser) {
      return NextResponse.json(
        { error: "Invalid Bar Enrollment Number, Email/Mobile, or Password." },
        { status: 401 }
      );
    }

    const ephemeralClient = createEphemeralSupabaseClient();
    const { data: signInData, error: signInError } =
      await ephemeralClient.auth.signInWithPassword({
        email: resolvedUser.email,
        password,
      });

    if (signInError || !signInData.session) {
      return NextResponse.json(
        { error: "Invalid Bar Enrollment Number, Email/Mobile, or Password." },
        { status: 401 }
      );
    }

    if (useOtpChallenge) {
      const secret = getOtpSigningSecret();
      const target =
        otpChannel === "sms" ? resolvedUser.mobile_number : resolvedUser.email;
      const code = generateNumericOtp();
      const otpHash = hashOtpCode({
        channel: otpChannel,
        purpose: "login_2fa",
        target,
        code,
        secret,
      });

      const now = Date.now();
      const { data: insertedOtp, error: otpErr } = await adminClient
        .from("otp_verifications")
        .insert({
          channel: otpChannel,
          purpose: "login_2fa",
          target,
          otp_hash: otpHash,
          resend_available_at: new Date(now + 60 * 1000).toISOString(),
          expires_at: new Date(now + 10 * 60 * 1000).toISOString(),
        })
        .select("id")
        .single();

      if (otpErr || !insertedOtp) {
        return NextResponse.json(
          { error: "Failed to initiate OTP second-factor challenge." },
          { status: 500 }
        );
      }

      let dispatch;
      try {
        dispatch = await dispatchOtpCode({
          channel: otpChannel,
          target,
          code,
          purpose: "login_2fa",
        });
      } catch (dispatchErr) {
        await adminClient.from("otp_verifications").delete().eq("id", insertedOtp.id);
        return NextResponse.json(
          {
            error:
              dispatchErr instanceof Error
                ? dispatchErr.message
                : "Failed to deliver sign-in OTP.",
          },
          { status: 502 }
        );
      }

      const sealedChallenge = sealJson<PendingLoginChallenge>(
        {
          userId: resolvedUser.id,
          email: resolvedUser.email,
          channel: otpChannel,
          target,
          accessToken: signInData.session.access_token,
          refreshToken: signInData.session.refresh_token,
          exp: Math.floor(Date.now() / 1000) + 5 * 60,
        },
        secret
      );

      const response = NextResponse.json({
        requiresOtp: true,
        channel: otpChannel,
        maskedTarget: maskTarget(otpChannel, target),
        cooldownSeconds: 60,
        devOtpCode: dispatch.devOtpCode,
      });

      response.cookies.set({
        name: LOGIN_CHALLENGE_COOKIE,
        value: sealedChallenge,
        httpOnly: true,
        secure: isSecureRequest(request),
        sameSite: "lax",
        path: "/",
        maxAge: 5 * 60,
      });

      return response;
    }

    const serverClient = await createSupabaseServerClient();
    const { error: setSessionErr } = await serverClient.auth.setSession({
      access_token: signInData.session.access_token,
      refresh_token: signInData.session.refresh_token,
    });

    if (setSessionErr) {
      return NextResponse.json(
        { error: "Failed to establish authenticated session." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      requiresOtp: false,
      status: resolvedUser.verification_status,
      redirectTo: getStatusRedirectPath(resolvedUser.verification_status),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Authentication request failed." },
      { status: 500 }
    );
  }
}
