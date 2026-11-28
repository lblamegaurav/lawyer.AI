import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  createOtpVerificationToken,
  hashScryptPassword,
  sealJson,
  unsealJson,
  verifyOtpVerificationToken,
  verifyScryptPassword,
} from "@/lib/security/crypto";
import {
  MAX_AVATAR_BYTES,
  MAX_DOCUMENT_BYTES,
  validateUploadedAvatar,
  validateUploadedDocument,
} from "@/lib/security/file-validation";
import {
  ADMIN_IDLE_TIMEOUT_SECONDS,
  getAdminCookieOptions,
  signAdminSessionJwt,
  verifyAdminSessionJwt,
  verifySameOriginRequest,
} from "@/lib/security/admin-session";
import {
  createLocalSignedVaultToken,
  signLocalClientUserJwt,
  signLocalLawyerSessionJwt,
  verifyLocalClientUserJwt,
  verifyLocalLawyerSessionJwt,
  verifyLocalSignedVaultToken,
} from "@/lib/local-store/db";

describe("Cryptographic & File Security Controls", () => {
  it("performs length-safe constant-time comparison", () => {
    expect(constantTimeEqual("482910", "482910")).toBe(true);
    expect(constantTimeEqual("482910", "482911")).toBe(false);
    expect(constantTimeEqual("482910", "short")).toBe(false);
  });

  it("hashes and verifies admin master passwords using scrypt", () => {
    const hash = hashScryptPassword("SuperSecretMasterPass#2026");
    expect(hash.startsWith("scrypt:")).toBe(true);
    expect(verifyScryptPassword("SuperSecretMasterPass#2026", hash)).toBe(true);
    expect(verifyScryptPassword("WrongPassword#2026", hash)).toBe(false);
    expect(verifyScryptPassword("anything", "malformed-hash")).toBe(false);
  });

  it("binds OTP verification tokens strictly to channel, purpose, and target", () => {
    const secret = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
    const token = createOtpVerificationToken(
      { channel: "email", purpose: "registration", target: "advocate@chambers.in" },
      secret
    );

    expect(
      verifyOtpVerificationToken(
        token,
        { channel: "email", purpose: "registration", target: "advocate@chambers.in" },
        secret
      )
    ).toBe(true);

    expect(
      verifyOtpVerificationToken(
        token,
        { channel: "email", purpose: "registration", target: "attacker@chambers.in" },
        secret
      )
    ).toBe(false);

    expect(
      verifyOtpVerificationToken(`${token}tampered`, {
        channel: "email",
        purpose: "registration",
        target: "advocate@chambers.in",
      }, secret)
    ).toBe(false);
  });

  it("seals and unseals login challenge payloads with AES-256-GCM", () => {
    const secret = "a-very-strong-32-plus-character-secret-key-for-gcm";
    const sealed = sealJson({ userId: "u-1", code: "123456" }, secret);
    expect(unsealJson<{ userId: string }>(sealed, secret)?.userId).toBe("u-1");
    expect(unsealJson(sealed, "wrong-secret-32-chars-minimum-123456")).toBeNull();
  });

  it("detects genuine PDF/PNG/JPEG magic bytes and rejects spoofed MIME uploads", async () => {
    const fakePdf = new File(["<html><script>alert(1)</script></html>"], "id.pdf", {
      type: "application/pdf",
    });
    await expect(validateUploadedDocument(fakePdf, "Bar ID")).rejects.toThrow(
      /binary file signature/i
    );

    const validPdfBytes = Buffer.from("%PDF-1.7\n1 0 obj\n<<>>\nendobj\n", "ascii");
    const realPdf = new File([validPdfBytes], "bar_cert.pdf", {
      type: "application/octet-stream",
    });
    const inspectedPdf = await validateUploadedDocument(realPdf, "Bar ID");
    expect(inspectedPdf.mimeType).toBe("application/pdf");
    expect(inspectedPdf.extension).toBe("pdf");

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00]);
    const realPng = new File([pngHeader], "govt.png", { type: "image/png" });
    const inspectedPng = await validateUploadedDocument(realPng, "Govt ID");
    expect(inspectedPng.mimeType).toBe("image/png");

    const oversized = new File([Buffer.alloc(MAX_DOCUMENT_BYTES + 1)], "huge.pdf", {
      type: "application/pdf",
    });
    await expect(validateUploadedDocument(oversized, "Bar ID")).rejects.toThrow(/5 MB/i);

    // Profile avatar enforces 2 MB limit and JPG/PNG only (rejects PDF even with valid PDF magic bytes)
    await expect(validateUploadedAvatar(realPdf)).rejects.toThrow(/signature/i);
    const oversizedAvatar = new File([Buffer.alloc(MAX_AVATAR_BYTES + 1)], "avatar.png", {
      type: "image/png",
    });
    await expect(validateUploadedAvatar(oversizedAvatar)).rejects.toThrow(/2 MB/i);
    const validAvatar = await validateUploadedAvatar(realPng);
    expect(validAvatar.mimeType).toBe("image/png");
  });

  it("enforces 30-minute idle expiration and separate secret verification on admin JWTs", async () => {
    const adminSecret =
      "admin-jwt-secret-must-be-distinct-and-at-least-32-characters-long";
    const lawyerSecret =
      "completely-different-supabase-jwt-secret-cannot-forge-admin-jwt";
    const now = 1_700_000_000;

    const { token, maxAgeSeconds } = await signAdminSessionJwt({
      adminEmail: "registrar@lexverify.in",
      secret: adminSecret,
      nowSeconds: now,
    });

    expect(maxAgeSeconds).toBe(ADMIN_IDLE_TIMEOUT_SECONDS);
    const verified = await verifyAdminSessionJwt(token, adminSecret, now + 60);
    expect(verified?.role).toBe("super_admin");
    expect(verified?.sub).toBe("registrar@lexverify.in");

    // Expired after 30m + 1s
    expect(
      await verifyAdminSessionJwt(token, adminSecret, now + ADMIN_IDLE_TIMEOUT_SECONDS + 1)
    ).toBeNull();

    // Cannot verify with another secret
    expect(await verifyAdminSessionJwt(token, lawyerSecret, now + 60)).toBeNull();
  });

  it("sets cookie secure flag based on actual HTTP vs HTTPS protocol and validates LAN origins", () => {
    const httpReq = new Request("http://192.168.84.126:3000/api/admin/login", {
      headers: {
        host: "192.168.84.126:3000",
        origin: "http://192.168.84.126:3000",
      },
    });
    expect(getAdminCookieOptions(1800, httpReq).secure).toBe(false);
    expect(verifySameOriginRequest(httpReq)).toBe(true);

    const httpsReq = new Request("https://registry.lexverify.in/api/admin/login", {
      headers: {
        host: "registry.lexverify.in",
        origin: "https://registry.lexverify.in",
        "x-forwarded-proto": "https",
      },
    });
    expect(getAdminCookieOptions(1800, httpsReq).secure).toBe(true);
    expect(verifySameOriginRequest(httpsReq)).toBe(true);

    const crossOriginReq = new Request("http://192.168.84.126:3000/api/admin/login", {
      headers: {
        host: "192.168.84.126:3000",
        origin: "http://evil.example.com",
      },
    });
    expect(verifySameOriginRequest(crossOriginReq)).toBe(false);
  });

  it("signs and verifies time-limited 5-minute local vault tokens", () => {
    process.env.OTP_SIGNING_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    const token = createLocalSignedVaultToken(
      {
        storagePath: "user-1/bar_certificate_abc.pdf",
        mimeType: "application/pdf",
        filename: "bar.pdf",
      },
      300
    );

    const decoded = verifyLocalSignedVaultToken(token);
    expect(decoded?.storagePath).toBe("user-1/bar_certificate_abc.pdf");
    expect(decoded?.mimeType).toBe("application/pdf");

    const expiredToken = createLocalSignedVaultToken(
      {
        storagePath: "user-1/bar_certificate_abc.pdf",
        mimeType: "application/pdf",
        filename: "bar.pdf",
      },
      -5
    );
    expect(verifyLocalSignedVaultToken(expiredToken)).toBeNull();
  });

  it("isolates Google user JWTs from lawyer JWTs", async () => {
    process.env.OTP_SIGNING_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

    const userJwt = await signLocalClientUserJwt({
      userId: "user-123",
      email: "citizen@gmail.com",
      fullName: "Citizen User",
      avatarUrl: null,
    });
    const lawyerJwt = await signLocalLawyerSessionJwt("lawyer-456");

    expect((await verifyLocalClientUserJwt(userJwt))?.email).toBe("citizen@gmail.com");
    expect(await verifyLocalLawyerSessionJwt(userJwt)).toBeNull();
    expect(await verifyLocalClientUserJwt(lawyerJwt)).toBeNull();
  });
});
