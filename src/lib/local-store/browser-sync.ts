import { cookies } from "next/headers";
import type { NextResponse } from "next/server";
import type {
  LawyerProfileRecord,
} from "@/lib/auth/lawyer-session";
import { getOtpSigningSecret, isSecureRequest } from "@/lib/env";
import type {
  LocalDocumentRow,
  LocalRegistryDb,
  LocalUserRow,
} from "@/lib/local-store/db";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";
import { sealJson, unsealJson } from "@/lib/security/crypto";

export const LOCAL_LAWYER_CTX_COOKIE = "local_lawyer_ctx";
export const LOCAL_LAWYER_REG_COOKIE = "local_lawyer_reg";

const COOKIE_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;
const REGISTRY_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;
const SAFE_COOKIE_CHAR_LIMIT = 3700;

export interface SealedLawyerSnapshot {
  v: 1;
  user: LocalUserRow;
  profile: LawyerProfileRecord;
  documents: LocalDocumentRow[];
}

function buildCompactSnapshot(
  params: {
    user: LocalUserRow;
    profile: LawyerProfileRecord;
    documents: LocalDocumentRow[];
  },
  includePasswordHash: boolean,
  secret: string
): string {
  const baseUser: LocalUserRow = {
    ...params.user,
    password_hash: includePasswordHash ? params.user.password_hash : "",
  };
  const docs = params.documents.filter(
    (d) => d.user_id === params.user.id && d.is_current
  );

  let snapshot: SealedLawyerSnapshot = {
    v: 1,
    user: baseUser,
    profile: { ...params.profile },
    documents: docs,
  };
  let sealed = sealJson(snapshot, secret);

  // Keep cookie reliably beneath browser 4 KB limits even with optional long bio/metadata
  if (sealed.length > SAFE_COOKIE_CHAR_LIMIT && snapshot.profile.bio) {
    snapshot = {
      ...snapshot,
      profile: {
        ...snapshot.profile,
        bio: snapshot.profile.bio.slice(0, 160),
      },
    };
    sealed = sealJson(snapshot, secret);
  }
  if (sealed.length > SAFE_COOKIE_CHAR_LIMIT) {
    snapshot = {
      ...snapshot,
      documents: docs.map((d) => ({ ...d, sha256_checksum: "" })),
    };
    sealed = sealJson(snapshot, secret);
  }

  return sealed;
}

/** Reads and unseals cross-lambda lawyer session and registry backup cookies cleanly. */
export async function readSealedLawyerSnapshots(): Promise<{
  ctx: SealedLawyerSnapshot | null;
  reg: SealedLawyerSnapshot | null;
}> {
  try {
    const cookieStore = await cookies();
    const secret = getOtpSigningSecret();
    const rawCtx = cookieStore.get(LOCAL_LAWYER_CTX_COOKIE)?.value;
    const rawReg = cookieStore.get(LOCAL_LAWYER_REG_COOKIE)?.value;

    const ctx = rawCtx ? unsealJson<SealedLawyerSnapshot>(rawCtx, secret) : null;
    const reg = rawReg ? unsealJson<SealedLawyerSnapshot>(rawReg, secret) : null;

    return {
      ctx: ctx?.v === 1 && ctx.user?.id && ctx.profile?.user_id === ctx.user.id ? ctx : null,
      reg: reg?.v === 1 && reg.user?.id && reg.profile?.user_id === reg.user.id ? reg : null,
    };
  } catch {
    return { ctx: null, reg: null };
  }
}

/** Upserts a verified sealed lawyer snapshot into local /tmp registry if missing or newer. */
export function hydrateLocalDbWithSnapshot(
  db: LocalRegistryDb,
  snapshot: SealedLawyerSnapshot
): boolean {
  let changed = false;

  const existingUser = db.users.find((u) => u.id === snapshot.user.id);
  if (!existingUser) {
    db.users.push(structuredClone(snapshot.user));
    changed = true;
  } else if (!existingUser.password_hash && snapshot.user.password_hash) {
    existingUser.password_hash = snapshot.user.password_hash;
    changed = true;
  }

  const existingProfileIdx = db.lawyer_profiles.findIndex(
    (p) => p.id === snapshot.profile.id || p.user_id === snapshot.profile.user_id
  );
  let replacedWithNewer = false;

  if (existingProfileIdx === -1) {
    db.lawyer_profiles.push(structuredClone(snapshot.profile));
    changed = true;
  } else {
    const existingMs = Date.parse(db.lawyer_profiles[existingProfileIdx].updated_at) || 0;
    const incomingMs = Date.parse(snapshot.profile.updated_at) || 0;
    if (incomingMs > existingMs) {
      db.lawyer_profiles[existingProfileIdx] = structuredClone(snapshot.profile);
      replacedWithNewer = true;
      changed = true;
    }
  }

  for (const doc of snapshot.documents) {
    const exists = db.lawyer_documents.some((d) => d.id === doc.id);
    if (!exists) {
      if (replacedWithNewer && doc.is_current) {
        for (const existingDoc of db.lawyer_documents) {
          if (
            existingDoc.lawyer_profile_id === doc.lawyer_profile_id &&
            existingDoc.document_type === doc.document_type &&
            existingDoc.is_current
          ) {
            existingDoc.is_current = false;
          }
        }
      }
      db.lawyer_documents.push(structuredClone(doc));
      changed = true;
    }
  }

  return changed;
}

function getOrderedSnapshots(
  snapshots: { ctx: SealedLawyerSnapshot | null; reg: SealedLawyerSnapshot | null },
  filterUserId?: string
): SealedLawyerSnapshot[] {
  const candidates = [snapshots.reg, snapshots.ctx].filter(
    (s): s is SealedLawyerSnapshot =>
      s !== null && (!filterUserId || s.user.id === filterUserId)
  );
  candidates.sort(
    (a, b) =>
      (Date.parse(a.profile.updated_at) || 0) -
      (Date.parse(b.profile.updated_at) || 0)
  );
  return candidates;
}

/**
 * Self-heals local /tmp storage on cold Vercel containers from encrypted HttpOnly browser cookies.
 * Avoids redundant disk writes when local DB already contains an up-to-date record.
 */
export async function syncLocalDbFromBrowserCookies(
  filterUserId?: string
): Promise<boolean> {
  const raw = await readSealedLawyerSnapshots();
  const candidates = getOrderedSnapshots(raw, filterUserId);
  if (candidates.length === 0) return false;

  const current = await readLocalDb();
  const needsSync = candidates.some((snap) => {
    const userExists = current.users.some(
      (u) => u.id === snap.user.id && (Boolean(u.password_hash) || !snap.user.password_hash)
    );
    const prof = current.lawyer_profiles.find(
      (p) => p.id === snap.profile.id || p.user_id === snap.profile.user_id
    );
    if (!userExists || !prof) return true;
    return (Date.parse(snap.profile.updated_at) || 0) > (Date.parse(prof.updated_at) || 0);
  });

  if (!needsSync) return false;

  return mutateLocalDb((db) => {
    let anyChanged = false;
    for (const snap of candidates) {
      if (hydrateLocalDbWithSnapshot(db, snap)) {
        anyChanged = true;
      }
    }
    return anyChanged;
  });
}

export function setLawyerContextCookie(
  response: NextResponse,
  request: Request,
  params: {
    user: LocalUserRow;
    profile: LawyerProfileRecord;
    documents: LocalDocumentRow[];
  }
): void {
  const secret = getOtpSigningSecret();
  response.cookies.set({
    name: LOCAL_LAWYER_CTX_COOKIE,
    value: buildCompactSnapshot(params, false, secret),
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

export function setLawyerRegistryCookie(
  response: NextResponse,
  request: Request,
  params: {
    user: LocalUserRow;
    profile: LawyerProfileRecord;
    documents: LocalDocumentRow[];
  }
): void {
  if (!params.user.password_hash) return;
  const secret = getOtpSigningSecret();
  response.cookies.set({
    name: LOCAL_LAWYER_REG_COOKIE,
    value: buildCompactSnapshot(params, true, secret),
    httpOnly: true,
    secure: isSecureRequest(request),
    sameSite: "lax",
    path: "/",
    maxAge: REGISTRY_MAX_AGE_SECONDS,
  });
}

export function clearLawyerContextCookie(response: NextResponse): void {
  response.cookies.delete(LOCAL_LAWYER_CTX_COOKIE);
}

/**
 * Refreshes encrypted cross-lambda cookies for a lawyer record in local DB.
 * Pass `onlyUpdateCtxIfMatches: true` from admin actions so an admin browser
 * doesn't silently log itself in as the target lawyer unless already signed in as them.
 */
export async function refreshLawyerSyncCookies(
  response: NextResponse,
  request: Request,
  db: LocalRegistryDb,
  userId: string,
  options?: { onlyUpdateCtxIfMatches?: boolean }
): Promise<void> {
  const user = db.users.find((u) => u.id === userId);
  const profile = db.lawyer_profiles.find((p) => p.user_id === userId);
  if (!user || !profile) return;

  const docs = db.lawyer_documents.filter(
    (d) => d.user_id === userId && d.is_current
  );
  const snapshot = { user, profile, documents: docs };

  if (options?.onlyUpdateCtxIfMatches) {
    const existing = await readSealedLawyerSnapshots();
    if (existing.reg?.user.id === userId) {
      setLawyerRegistryCookie(response, request, snapshot);
    }
    if (existing.ctx?.user.id === userId) {
      setLawyerContextCookie(response, request, snapshot);
    }
    return;
  }

  setLawyerContextCookie(response, request, snapshot);
  setLawyerRegistryCookie(response, request, snapshot);
}
