import { NextRequest, NextResponse } from "next/server";
import { adminLoginSchema } from "@/lib/validation/admin";
import { getAdminAuthEnv } from "@/lib/env";
import { constantTimeEqual, verifyScryptPassword } from "@/lib/security/crypto";
import {
  buildAdminAttemptKeys,
  checkAdminLockout,
  clearAdminFailures,
  extractClientIp,
  recordAdminFailure,
} from "@/lib/security/admin-rate-limit";
import {
  getAdminCookieOptions,
  signAdminSessionJwt,
  verifySameOriginRequest,
} from "@/lib/security/admin-session";

export async function POST(request: NextRequest) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = adminLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid admin login input." },
        { status: 400 }
      );
    }

    const { email, masterPassword, pin } = parsed.data;
    const adminEnv = getAdminAuthEnv();
    const clientIp = extractClientIp(request);
    const attemptKeys = buildAdminAttemptKeys(clientIp, email);

    const lockout = await checkAdminLockout(attemptKeys);
    if (lockout.locked) {
      return NextResponse.json(
        {
          error:
            "Admin access gate is temporarily locked for 15 minutes due to 3 consecutive failed attempts.",
          lockedUntil: lockout.lockedUntil,
          remainingAttempts: 0,
        },
        { status: 429 }
      );
    }

    // Evaluate all three credentials uniformly to avoid timing leakage
    const emailValid = constantTimeEqual(email.toLowerCase(), adminEnv.email);
    const passwordValid = verifyScryptPassword(
      masterPassword,
      adminEnv.masterPasswordHash
    );
    const pinValid = constantTimeEqual(pin, adminEnv.secretPin);

    if (!emailValid || !passwordValid || !pinValid) {
      const failure = await recordAdminFailure(attemptKeys);
      if (failure.locked) {
        return NextResponse.json(
          {
            error:
              "Maximum failed admin verification attempts reached. Access locked for 15 minutes.",
            lockedUntil: failure.lockedUntil,
            remainingAttempts: 0,
          },
          { status: 429 }
        );
      }

      return NextResponse.json(
        {
          error: `Verification failed. ${failure.remainingAttempts} attempt(s) remaining before 15-minute lockout.`,
          remainingAttempts: failure.remainingAttempts,
        },
        { status: 401 }
      );
    }

    await clearAdminFailures(attemptKeys);

    const { token, maxAgeSeconds } = await signAdminSessionJwt({
      adminEmail: adminEnv.email,
      secret: adminEnv.jwtSecret,
    });

    const response = NextResponse.json({
      authenticated: true,
      redirectTo: "/admin/dashboard",
    });

    response.cookies.set({
      ...getAdminCookieOptions(maxAgeSeconds, request),
      value: token,
    });

    return response;
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin gate verification failed." },
      { status: 500 }
    );
  }
}
