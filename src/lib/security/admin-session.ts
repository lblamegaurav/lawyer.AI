import crypto from "node:crypto";
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { SignJWT, jwtVerify } from "jose";
import { getAdminAuthEnv, isSecureRequest } from "@/lib/env";

export const ADMIN_SESSION_COOKIE = "admin_session";
export const ADMIN_IDLE_TIMEOUT_SECONDS = 30 * 60; // 30 minutes
export const ADMIN_MAX_ABSOLUTE_SECONDS = 8 * 60 * 60; // 8 hours absolute cap

const JWT_ISSUER = "lexverify-admin-gate";
const JWT_AUDIENCE = "lexverify-admin-portal";

export interface AdminSessionPayload {
  sub: string;
  role: "super_admin";
  jti: string;
  absoluteExp: number;
  iat: number;
  exp: number;
}

function getSecretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

export async function signAdminSessionJwt(params: {
  adminEmail: string;
  secret: string;
  nowSeconds?: number;
  absoluteExp?: number;
  jti?: string;
}): Promise<{ token: string; maxAgeSeconds: number }> {
  const now = params.nowSeconds ?? Math.floor(Date.now() / 1000);
  const absoluteExp = params.absoluteExp ?? now + ADMIN_MAX_ABSOLUTE_SECONDS;
  const idleExp = now + ADMIN_IDLE_TIMEOUT_SECONDS;
  const exp = Math.min(idleExp, absoluteExp);
  const maxAgeSeconds = Math.max(0, exp - now);
  const jti = params.jti ?? crypto.randomUUID();

  const token = await new SignJWT({
    role: "super_admin",
    absoluteExp,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer(JWT_ISSUER)
    .setAudience(JWT_AUDIENCE)
    .setSubject(params.adminEmail.toLowerCase())
    .setJti(jti)
    .setIssuedAt(now)
    .setExpirationTime(exp)
    .sign(getSecretKey(params.secret));

  return { token, maxAgeSeconds };
}

export async function verifyAdminSessionJwt(
  token: string,
  secret: string,
  nowSeconds?: number
): Promise<AdminSessionPayload | null> {
  if (!token) return null;
  try {
    const now = nowSeconds ?? Math.floor(Date.now() / 1000);
    const { payload } = await jwtVerify(token, getSecretKey(secret), {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
      currentDate: new Date(now * 1000),
    });

    if (
      payload.role !== "super_admin" ||
      typeof payload.sub !== "string" ||
      typeof payload.jti !== "string" ||
      typeof payload.absoluteExp !== "number" ||
      typeof payload.exp !== "number" ||
      typeof payload.iat !== "number"
    ) {
      return null;
    }

    if (payload.absoluteExp <= now || payload.exp <= now) {
      return null;
    }

    return {
      sub: payload.sub,
      role: "super_admin",
      jti: payload.jti,
      absoluteExp: payload.absoluteExp,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
  }
}

export function getAdminCookieOptions(
  maxAgeSeconds: number,
  request?: Request | NextRequest
) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "strict" as const,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function requireAdminSessionFromRequest(
  request?: NextRequest
): Promise<AdminSessionPayload | null> {
  let jwtSecret: string;
  try {
    jwtSecret = getAdminAuthEnv().jwtSecret;
  } catch {
    return null;
  }

  let token: string | undefined;
  if (request) {
    token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  } else {
    const cookieStore = await cookies();
    token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  }

  if (!token) return null;
  return verifyAdminSessionJwt(token, jwtSecret);
}

/**
 * Validates that state-changing requests originate from the same host,
 * supporting direct localhost, LAN IP (e.g. 192.168.x.x:3000), and reverse proxies.
 */
export function verifySameOriginRequest(request: Request): boolean {
  const allowedHosts = new Set<string>();
  const host = request.headers.get("host")?.trim();
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  if (host) allowedHosts.add(host.toLowerCase());
  if (forwardedHost) allowedHosts.add(forwardedHost.toLowerCase());
  if (allowedHosts.size === 0) return true;

  const origin = request.headers.get("origin");
  if (origin) {
    try {
      return allowedHosts.has(new URL(origin).host.toLowerCase());
    } catch {
      return false;
    }
  }

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return allowedHosts.has(new URL(referer).host.toLowerCase());
    } catch {
      return false;
    }
  }

  return true;
}
