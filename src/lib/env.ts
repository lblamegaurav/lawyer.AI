function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function isRealValue(value: string | undefined, placeholders: string[]): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;
  return !placeholders.some((p) => trimmed.includes(p));
}

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !anon || !service) return false;
  if (!isRealValue(url, ["your-project-ref", "example.supabase.co"])) return false;
  if (!isRealValue(anon, ["your-supabase-anon-key"])) return false;
  if (!isRealValue(service, ["your-supabase-service-role-key"])) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function hasPublicSupabaseEnv(): boolean {
  return isSupabaseConfigured();
}

export function isSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST?.trim();
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim();
  return Boolean(
    host &&
      user &&
      pass &&
      from &&
      isRealValue(pass, ["re_your_api_key", "your_smtp_password"])
  );
}

export function isTwilioConfigured(): boolean {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  return Boolean(
    sid &&
      token &&
      from &&
      isRealValue(sid, ["ACxxxxxxxx"]) &&
      isRealValue(token, ["your_twilio_auth_token"]) &&
      isRealValue(from, ["+15550000000"])
  );
}

export function isDevOtpPreviewEnabled(): boolean {
  return (
    process.env.ALLOW_DEV_OTP_PREVIEW?.trim() === "true" ||
    process.env.NODE_ENV !== "production"
  );
}

export function isGoogleOAuthConfigured(): boolean {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  return Boolean(
    clientId &&
      clientSecret &&
      isRealValue(clientId, ["your-google-client-id"]) &&
      isRealValue(clientSecret, ["your-google-client-secret"])
  );
}

export function getGoogleOAuthEnv() {
  return {
    clientId: requireEnv("GOOGLE_CLIENT_ID"),
    clientSecret: requireEnv("GOOGLE_CLIENT_SECRET"),
  };
}

export function isSecureRequest(request?: Request): boolean {
  if (request) {
    const forwardedProto = request.headers
      .get("x-forwarded-proto")
      ?.split(",")[0]
      ?.trim()
      .toLowerCase();
    if (forwardedProto) {
      return forwardedProto === "https";
    }
    try {
      return new URL(request.url).protocol === "https:";
    } catch {
      return false;
    }
  }
  return process.env.NEXT_PUBLIC_APP_URL?.trim().startsWith("https://") ?? false;
}

export function getPublicSupabaseEnv() {
  return {
    url: requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    anonKey: requireEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  };
}

export function getServiceSupabaseEnv() {
  return {
    url: requireEnv("NEXT_PUBLIC_SUPABASE_URL"),
    serviceRoleKey: requireEnv("SUPABASE_SERVICE_ROLE_KEY"),
    storageBucket: process.env.SUPABASE_STORAGE_BUCKET?.trim() || "lawyer-documents",
  };
}

export function getOtpSigningSecret(): string {
  const secret = requireEnv("OTP_SIGNING_SECRET");
  if (secret.length < 32) {
    throw new Error("OTP_SIGNING_SECRET must be at least 32 characters long");
  }
  return secret;
}

export function getAdminAuthEnv() {
  const jwtSecret = requireEnv("ADMIN_JWT_SECRET");
  if (jwtSecret.length < 32) {
    throw new Error("ADMIN_JWT_SECRET must be at least 32 characters long");
  }
  const pin = requireEnv("ADMIN_SECRET_PIN");
  if (!/^\d{6}$/.test(pin)) {
    throw new Error("ADMIN_SECRET_PIN must be exactly 6 numeric digits");
  }
  return {
    email: requireEnv("ADMIN_EMAIL").toLowerCase(),
    masterPasswordHash: requireEnv("ADMIN_MASTER_PASSWORD_HASH"),
    secretPin: pin,
    jwtSecret,
  };
}

export function getSmtpEnv() {
  const portRaw = process.env.SMTP_PORT?.trim() || "465";
  const port = Number.parseInt(portRaw, 10);
  if (!Number.isFinite(port) || port <= 0) {
    throw new Error("SMTP_PORT must be a valid positive integer");
  }
  return {
    host: requireEnv("SMTP_HOST"),
    port,
    secure: process.env.SMTP_SECURE?.trim() !== "false",
    user: requireEnv("SMTP_USER"),
    pass: requireEnv("SMTP_PASS"),
    from: requireEnv("SMTP_FROM"),
  };
}

export function getTwilioEnv() {
  return {
    accountSid: requireEnv("TWILIO_ACCOUNT_SID"),
    authToken: requireEnv("TWILIO_AUTH_TOKEN"),
    fromNumber: requireEnv("TWILIO_FROM_NUMBER"),
  };
}

export function getSupportContact() {
  return {
    email: process.env.SUPPORT_CONTACT_EMAIL?.trim() || "compliance@lexverify.in",
    phone: process.env.SUPPORT_CONTACT_PHONE?.trim() || "+91-11-4000-0100",
  };
}
