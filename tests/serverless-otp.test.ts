import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { deterministicUuid } from "@/lib/cases/workspace-seeds";
import { hydrateLocalDbWithSnapshot } from "@/lib/local-store/browser-sync";
import {
  getDataRoot,
  makeDefaultProfile,
  type LocalRegistryDb,
} from "@/lib/local-store/db";
import { hashOtpCode } from "@/lib/security/crypto";
import {
  getOtpChallengeCookieName,
  sealOtpChallengeCookie,
  unsealOtpChallengeCookie,
} from "@/lib/security/otp-challenge";

const SECRET = "test-signing-secret-at-least-32-chars-long";

describe("Serverless storage & OTP challenge cookie fallback", () => {
  const originalEnv = {
    LOCAL_DATA_DIR: process.env.LOCAL_DATA_DIR,
    VERCEL: process.env.VERCEL,
    AWS_LAMBDA_FUNCTION_NAME: process.env.AWS_LAMBDA_FUNCTION_NAME,
  };

  afterEach(() => {
    for (const [key, val] of Object.entries(originalEnv)) {
      if (val === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = val;
      }
    }
  });

  it("uses OS tmpdir when running on Vercel without LOCAL_DATA_DIR", () => {
    delete process.env.LOCAL_DATA_DIR;
    process.env.VERCEL = "1";
    expect(getDataRoot()).toBe(path.join(os.tmpdir(), "lexverify-local-data"));
  });

  it("respects explicit LOCAL_DATA_DIR even on Vercel", () => {
    process.env.LOCAL_DATA_DIR = "/custom/vault/dir";
    process.env.VERCEL = "1";
    expect(getDataRoot()).toBe("/custom/vault/dir");
  });

  it("uses project .local-data outside serverless environments", () => {
    delete process.env.LOCAL_DATA_DIR;
    delete process.env.VERCEL;
    delete process.env.AWS_LAMBDA_FUNCTION_NAME;
    expect(getDataRoot()).toBe(path.join(process.cwd(), ".local-data"));
  });

  it("seals and unseals scoped OTP challenge cookies and enforces channel/purpose/target binding", () => {
    const emailCookie = getOtpChallengeCookieName("registration", "email");
    const smsCookie = getOtpChallengeCookieName("registration", "sms");
    expect(emailCookie).not.toBe(smsCookie);

    const otpHash = hashOtpCode({
      channel: "email",
      purpose: "registration",
      target: "counsel@chambers.in",
      code: "482910",
      secret: SECRET,
    });

    const sealed = sealOtpChallengeCookie(
      {
        channel: "email",
        purpose: "registration",
        target: "counsel@chambers.in",
        otpHash,
        resendAvailableAtMs: Date.now() + 60_000,
        expiresAtMs: Date.now() + 600_000,
      },
      SECRET
    );

    const valid = unsealOtpChallengeCookie(
      sealed,
      {
        channel: "email",
        purpose: "registration",
        target: "counsel@chambers.in",
      },
      SECRET
    );
    expect(valid?.otpHash).toBe(otpHash);

    // Must reject mismatched channel, purpose, or target
    expect(
      unsealOtpChallengeCookie(
        sealed,
        {
          channel: "sms",
          purpose: "registration",
          target: "counsel@chambers.in",
        },
        SECRET
      )
    ).toBeNull();

    expect(
      unsealOtpChallengeCookie(
        sealed,
        {
          channel: "email",
          purpose: "login_2fa",
          target: "counsel@chambers.in",
        },
        SECRET
      )
    ).toBeNull();

    expect(
      unsealOtpChallengeCookie(
        sealed,
        {
          channel: "email",
          purpose: "registration",
          target: "attacker@chambers.in",
        },
        SECRET
      )
    ).toBeNull();
  });

  it("hydrates empty local /tmp DB across serverless containers without downgrading newer state", () => {
    const emptyDb = (): LocalRegistryDb => ({
      users: [],
      client_users: [],
      lawyer_profiles: [],
      lawyer_documents: [],
      cases_showcase: [],
      case_documents: [],
      case_workspaces: [],
      client_ai_conversations: [],
      admin_audit_logs: [],
      otp_verifications: [],
      admin_login_attempts: [],
    });

    const userId = "11111111-1111-4111-8111-111111111111";
    const pendingProfile = makeDefaultProfile({
      userId,
      stateBarCouncil: "Bar Council of Himachal Pradesh",
      barEnrollmentNumber: "HP/01/2019",
      copNumber: "COP/HP/2019/001",
      yearOfEnrollment: 2019,
    });
    pendingProfile.updated_at = "2026-11-29T03:00:00.000Z";

    const activeProfile = {
      ...pendingProfile,
      verification_status: "active" as const,
      verified_at: "2026-11-29T03:05:00.000Z",
      updated_at: "2026-11-29T03:05:00.000Z",
    };

    const db = emptyDb();
    const pendingSnap = {
      v: 1 as const,
      user: {
        id: userId,
        full_name: "Advocate Gaurav Morya",
        email: "counsel@chambers.in",
        mobile_number: "+919876543210",
        password_hash: "scrypt$hash",
        role: "lawyer" as const,
        email_verified: true,
        mobile_verified: true,
        created_at: "2026-11-29T03:00:00.000Z",
      },
      profile: pendingProfile,
      documents: [],
    };

    expect(hydrateLocalDbWithSnapshot(db, pendingSnap)).toBe(true);
    expect(db.lawyer_profiles[0]?.verification_status).toBe("pending");

    // Newer active snapshot upgrades local store cleanly
    const activeSnap = { ...pendingSnap, profile: activeProfile };
    expect(hydrateLocalDbWithSnapshot(db, activeSnap)).toBe(true);
    expect(db.lawyer_profiles[0]?.verification_status).toBe("active");

    // Older pending snapshot must NEVER overwrite newer active record
    expect(hydrateLocalDbWithSnapshot(db, pendingSnap)).toBe(false);
    expect(db.lawyer_profiles[0]?.verification_status).toBe("active");
  });

  it("generates deterministic UUIDv4-formatted showcase case IDs across containers", () => {
    const a = deterministicUuid("case:prof-1:LEX-2026-0418");
    const b = deterministicUuid("case:prof-1:LEX-2026-0418");
    const c = deterministicUuid("case:prof-2:LEX-2026-0418");
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(z.string().uuid().safeParse(a).success).toBe(true);
  });
});
