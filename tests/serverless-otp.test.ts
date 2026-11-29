import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { getDataRoot } from "@/lib/local-store/db";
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
});
