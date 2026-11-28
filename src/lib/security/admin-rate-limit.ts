import type { NextRequest } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { sha256Hex } from "@/lib/security/crypto";
import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";

export const MAX_ADMIN_LOGIN_ATTEMPTS = 3;
export const ADMIN_LOCKOUT_MINUTES = 15;

export interface LockoutStatus {
  locked: boolean;
  lockedUntil: string | null;
  remainingAttempts: number;
}

export function extractClientIp(request: NextRequest | Request): string {
  const xff = request.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export function buildAdminAttemptKeys(ip: string, email: string): string[] {
  const ipHash = sha256Hex(`ip:${ip}`);
  const gateHash = sha256Hex(`gate:${email.trim().toLowerCase()}`);
  return [`ip:${ipHash}`, `gate:${gateHash}`];
}

function evaluateAttemptRows(
  rows: Array<{ failed_attempts: number; locked_until: string | null }>
): LockoutStatus {
  const now = Date.now();
  let latestLockMs = 0;
  let maxFailures = 0;

  for (const row of rows) {
    if (row.locked_until) {
      const lockMs = Date.parse(row.locked_until);
      if (Number.isFinite(lockMs) && lockMs > now && lockMs > latestLockMs) {
        latestLockMs = lockMs;
      }
    }
    const lockExpired = row.locked_until ? Date.parse(row.locked_until) <= now : false;
    if (!lockExpired && row.failed_attempts > maxFailures) {
      maxFailures = row.failed_attempts;
    }
  }

  if (latestLockMs > now) {
    return {
      locked: true,
      lockedUntil: new Date(latestLockMs).toISOString(),
      remainingAttempts: 0,
    };
  }

  return {
    locked: false,
    lockedUntil: null,
    remainingAttempts: Math.max(0, MAX_ADMIN_LOGIN_ATTEMPTS - maxFailures),
  };
}

export async function checkAdminLockout(keys: string[]): Promise<LockoutStatus> {
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const matching = db.admin_login_attempts.filter((a) => keys.includes(a.attempt_key));
    return evaluateAttemptRows(matching);
  }

  const supabase = createSupabaseAdminClient();
  const { data, error } = await supabase
    .from("admin_login_attempts")
    .select("attempt_key, failed_attempts, locked_until")
    .in("attempt_key", keys);

  if (error) {
    throw new Error(`Failed to evaluate admin rate limit state: ${error.message}`);
  }

  return evaluateAttemptRows(data ?? []);
}

export async function recordAdminFailure(keys: string[]): Promise<LockoutStatus> {
  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      const lockIso = new Date(now + ADMIN_LOCKOUT_MINUTES * 60 * 1000).toISOString();

      const updatedRows: Array<{ failed_attempts: number; locked_until: string | null }> = [];

      for (const key of keys) {
        let existing = db.admin_login_attempts.find((r) => r.attempt_key === key);
        if (!existing) {
          existing = {
            attempt_key: key,
            failed_attempts: 1,
            locked_until: null,
            last_attempt_at: nowIso,
          };
          db.admin_login_attempts.push(existing);
        } else {
          const lockExpired = existing.locked_until
            ? Date.parse(existing.locked_until) <= now
            : false;
          existing.failed_attempts = lockExpired ? 1 : existing.failed_attempts + 1;
          existing.locked_until =
            existing.failed_attempts >= MAX_ADMIN_LOGIN_ATTEMPTS ? lockIso : null;
          existing.last_attempt_at = nowIso;
        }
        updatedRows.push(existing);
      }

      return evaluateAttemptRows(updatedRows);
    });
  }

  const supabase = createSupabaseAdminClient();
  let latestLockIso: string | null = null;
  let isLocked = false;
  let highestFailed = 0;

  for (const key of keys) {
    const { data, error } = await supabase.rpc("record_admin_login_failure", {
      p_attempt_key: key,
      p_max_attempts: MAX_ADMIN_LOGIN_ATTEMPTS,
      p_lock_minutes: ADMIN_LOCKOUT_MINUTES,
    });

    if (error) {
      throw new Error(`Failed to persist admin failure counter: ${error.message}`);
    }

    const row = Array.isArray(data) ? data[0] : data;
    if (row) {
      if (row.is_locked && row.locked_until) {
        isLocked = true;
        if (!latestLockIso || Date.parse(row.locked_until) > Date.parse(latestLockIso)) {
          latestLockIso = row.locked_until;
        }
      }
      if (typeof row.failed_attempts === "number" && row.failed_attempts > highestFailed) {
        highestFailed = row.failed_attempts;
      }
    }
  }

  return {
    locked: isLocked,
    lockedUntil: latestLockIso,
    remainingAttempts: isLocked ? 0 : Math.max(0, MAX_ADMIN_LOGIN_ATTEMPTS - highestFailed),
  };
}

export async function clearAdminFailures(keys: string[]): Promise<void> {
  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      db.admin_login_attempts = db.admin_login_attempts.filter(
        (r) => !keys.includes(r.attempt_key)
      );
    });
    return;
  }

  const supabase = createSupabaseAdminClient();
  await supabase.from("admin_login_attempts").delete().in("attempt_key", keys);
}
