import crypto from "node:crypto";

// Valid pre-computed scrypt digest used when an unknown admin email is supplied,
// preventing credential-enumeration via timing side channels.
const DUMMY_SCRYPT_HASH =
  "scrypt:00112233445566778899aabbccddeeff:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

/**
 * Constant-time string comparison using fixed-length SHA-256 digests so
 * input length differences cannot leak via timing or throw RangeError.
 */
export function constantTimeEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash("sha256").update(a, "utf8").digest();
  const digestB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function hashScryptPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto
    .scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 })
    .toString("hex");
  return `scrypt:${salt}:${derived}`;
}

export function verifyScryptPassword(password: string, storedHash: string): boolean {
  const delimiter = storedHash.includes(":") ? ":" : "$";
  const parts = storedHash.split(delimiter);
  const isValidFormat =
    parts.length === 3 &&
    parts[0] === "scrypt" &&
    /^[0-9a-f]+$/i.test(parts[1] ?? "") &&
    /^[0-9a-f]+$/i.test(parts[2] ?? "");
  const targetHash = isValidFormat ? storedHash : DUMMY_SCRYPT_HASH;
  const targetDelimiter = targetHash.includes(":") ? ":" : "$";
  const [, saltHex, hashHex] = targetHash.split(targetDelimiter);

  const derived = crypto.scryptSync(password, saltHex, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  const expected = Buffer.from(hashHex, "hex");
  if (derived.length !== expected.length || !isValidFormat) {
    // Still execute timingSafeEqual on equal-sized buffers to keep timing uniform
    crypto.timingSafeEqual(derived, Buffer.alloc(derived.length));
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

export function generateNumericOtp(): string {
  return crypto.randomInt(100000, 1000000).toString();
}

export function hashOtpCode(params: {
  channel: "email" | "sms";
  purpose: "registration" | "login_2fa";
  target: string;
  code: string;
  secret: string;
}): string {
  return crypto
    .createHmac("sha256", params.secret)
    .update(`${params.channel}|${params.purpose}|${params.target}|${params.code}`)
    .digest("hex");
}

export interface OtpProofPayload {
  channel: "email" | "sms";
  purpose: "registration" | "login_2fa";
  target: string;
  exp: number;
}

export function createOtpVerificationToken(
  payload: Omit<OtpProofPayload, "exp">,
  secret: string,
  ttlSeconds = 30 * 60
): string {
  const fullPayload: OtpProofPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`otp-proof:${encoded}`)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyOtpVerificationToken(
  token: string,
  expected: { channel: "email" | "sms"; purpose: "registration" | "login_2fa"; target: string },
  secret: string
): boolean {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return false;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return false;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`otp-proof:${encoded}`)
    .digest("base64url");

  if (!constantTimeEqual(sig, expectedSig)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as OtpProofPayload;
    const now = Math.floor(Date.now() / 1000);
    return (
      parsed.exp > now &&
      parsed.channel === expected.channel &&
      parsed.purpose === expected.purpose &&
      constantTimeEqual(parsed.target, expected.target)
    );
  } catch {
    return false;
  }
}

export function sealJson<T>(data: T, secret: string): string {
  const key = crypto.createHash("sha256").update(secret, "utf8").digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify(data), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("base64url")}.${tag.toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function unsealJson<T>(token: string, secret: string): T | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, cipherB64] = parts;
    const key = crypto.createHash("sha256").update(secret, "utf8").digest();
    const iv = Buffer.from(ivB64, "base64url");
    const tag = Buffer.from(tagB64, "base64url");
    const ciphertext = Buffer.from(cipherB64, "base64url");
    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    return JSON.parse(decrypted.toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function sha256Hex(data: Buffer | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}
