import fs from "node:fs";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import type {
  CaseShowcaseRecord,
  JurisdictionPair,
  LawyerDocumentMeta,
  LawyerProfileRecord,
  LawyerUserRecord,
  VerificationStatus,
} from "@/lib/auth/lawyer-session";
import type {
  CaseDocumentRecord,
  CaseWorkspaceState,
  ClientAiConversationRecord,
} from "@/lib/cases/types";
import { getOtpSigningSecret } from "@/lib/env";
import { constantTimeEqual } from "@/lib/security/crypto";

export const LOCAL_LAWYER_SESSION_COOKIE = "lexverify_local_session";
export const LOCAL_USER_SESSION_COOKIE = "lexverify_user_session";

export interface LocalClientUserRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  provider: "google";
  created_at: string;
}

export interface LocalUserRow extends LawyerUserRecord {
  password_hash: string;
}

export interface LocalDocumentRow extends LawyerDocumentMeta {
  lawyer_profile_id: string;
  user_id: string;
  storage_bucket: string;
  storage_path: string;
  sha256_checksum: string;
  is_current: boolean;
}

export interface LocalAuditLogRow {
  id: string;
  lawyer_profile_id: string;
  admin_identifier: string;
  action: "approved" | "rejected" | "suspended" | "reinstated" | "document_viewed";
  previous_status: string | null;
  new_status: string | null;
  reason: string | null;
  checklist_verified: Record<string, boolean> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
}

export interface LocalOtpRow {
  id: string;
  channel: "email" | "sms";
  purpose: "registration" | "login_2fa";
  target: string;
  otp_hash: string;
  attempts: number;
  max_attempts: number;
  resend_available_at: string;
  expires_at: string;
  verified_at: string | null;
  created_at: string;
}

export interface LocalAdminAttemptRow {
  attempt_key: string;
  failed_attempts: number;
  locked_until: string | null;
  last_attempt_at: string;
}

export interface LocalRegistryDb {
  users: LocalUserRow[];
  client_users: LocalClientUserRow[];
  lawyer_profiles: LawyerProfileRecord[];
  lawyer_documents: LocalDocumentRow[];
  cases_showcase: CaseShowcaseRecord[];
  case_documents: CaseDocumentRecord[];
  case_workspaces: CaseWorkspaceState[];
  client_ai_conversations: ClientAiConversationRecord[];
  admin_audit_logs: LocalAuditLogRow[];
  otp_verifications: LocalOtpRow[];
  admin_login_attempts: LocalAdminAttemptRow[];
}

export function getDataRoot(): string {
  const configured = process.env.LOCAL_DATA_DIR?.trim();
  if (configured) return configured;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), "lexverify-local-data");
  }
  return path.join(process.cwd(), ".local-data");
}

function getDbFilePath(): string {
  return path.join(getDataRoot(), "registry.json");
}

export function getVaultDirPath(): string {
  return path.join(getDataRoot(), "vault");
}

const EMPTY_DB: LocalRegistryDb = {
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
};

let writeQueue: Promise<unknown> = Promise.resolve();

async function ensureStorageDirs() {
  await fsp.mkdir(getVaultDirPath(), { recursive: true });
}

export async function readLocalDb(): Promise<LocalRegistryDb> {
  await ensureStorageDirs();
  const dbPath = getDbFilePath();
  if (!fs.existsSync(dbPath)) {
    return structuredClone(EMPTY_DB);
  }
  const raw = await fsp.readFile(dbPath, "utf8");
  const parsed = JSON.parse(raw) as Partial<LocalRegistryDb>;
  return {
    users: parsed.users ?? [],
    client_users: parsed.client_users ?? [],
    lawyer_profiles: parsed.lawyer_profiles ?? [],
    lawyer_documents: parsed.lawyer_documents ?? [],
    cases_showcase: parsed.cases_showcase ?? [],
    case_documents: parsed.case_documents ?? [],
    case_workspaces: parsed.case_workspaces ?? [],
    client_ai_conversations: parsed.client_ai_conversations ?? [],
    admin_audit_logs: parsed.admin_audit_logs ?? [],
    otp_verifications: parsed.otp_verifications ?? [],
    admin_login_attempts: parsed.admin_login_attempts ?? [],
  };
}

export function mutateLocalDb<T>(
  mutator: (db: LocalRegistryDb) => Promise<T> | T
): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await readLocalDb();
    const result = await mutator(db);
    await ensureStorageDirs();
    const dbPath = getDbFilePath();
    const tmpPath = `${dbPath}.${crypto.randomUUID()}.tmp`;
    await fsp.writeFile(tmpPath, JSON.stringify(db, null, 2), "utf8");
    await fsp.rename(tmpPath, dbPath);
    return result;
  });
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function writeVaultFile(storagePath: string, buffer: Buffer): Promise<void> {
  const vaultRoot = path.resolve(getVaultDirPath());
  const resolved = path.resolve(vaultRoot, storagePath);
  if (!resolved.startsWith(vaultRoot + path.sep)) {
    throw new Error("Invalid vault storage path");
  }
  await fsp.mkdir(path.dirname(resolved), { recursive: true });
  await fsp.writeFile(resolved, buffer);
}

export async function removeVaultFiles(storagePaths: string[]): Promise<void> {
  const vaultRoot = path.resolve(getVaultDirPath());
  for (const rel of storagePaths) {
    const resolved = path.resolve(vaultRoot, rel);
    if (resolved.startsWith(vaultRoot + path.sep)) {
      await fsp.rm(resolved, { force: true }).catch(() => {});
    }
  }
}

export async function readVaultFile(storagePath: string): Promise<Buffer> {
  const vaultRoot = path.resolve(getVaultDirPath());
  const resolved = path.resolve(vaultRoot, storagePath);
  if (!resolved.startsWith(vaultRoot + path.sep)) {
    throw new Error("Invalid vault storage path");
  }
  return fsp.readFile(resolved);
}

export interface LocalSignedVaultTokenPayload {
  storagePath: string;
  mimeType: "application/pdf" | "image/jpeg" | "image/png";
  filename: string;
  exp: number;
}

export function createLocalSignedVaultToken(
  payload: Omit<LocalSignedVaultTokenPayload, "exp">,
  ttlSeconds = 300
): string {
  const secret = getOtpSigningSecret();
  const fullPayload: LocalSignedVaultTokenPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", secret)
    .update(`local-vault:${encoded}`)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyLocalSignedVaultToken(
  token: string
): LocalSignedVaultTokenPayload | null {
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const secret = getOtpSigningSecret();
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`local-vault:${encoded}`)
    .digest("base64url");

  if (!constantTimeEqual(sig, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as LocalSignedVaultTokenPayload;
    if (parsed.exp <= Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function signLocalLawyerSessionJwt(userId: string): Promise<string> {
  const key = new TextEncoder().encode(getOtpSigningSecret());
  return new SignJWT({ role: "lawyer" })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("lexverify-local-lawyer")
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function verifyLocalLawyerSessionJwt(
  token: string
): Promise<{ userId: string } | null> {
  if (!token) return null;
  try {
    const key = new TextEncoder().encode(getOtpSigningSecret());
    const { payload } = await jwtVerify(token, key, {
      issuer: "lexverify-local-lawyer",
    });
    if (payload.role !== "lawyer" || typeof payload.sub !== "string") {
      return null;
    }
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

export interface LocalClientUserSessionPayload {
  userId: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
}

export async function signLocalClientUserJwt(
  user: LocalClientUserSessionPayload
): Promise<string> {
  const key = new TextEncoder().encode(getOtpSigningSecret());
  return new SignJWT({
    role: "user",
    email: user.email,
    fullName: user.fullName,
    avatarUrl: user.avatarUrl,
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuer("lexverify-local-user")
    .setSubject(user.userId)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(key);
}

export async function verifyLocalClientUserJwt(
  token: string
): Promise<LocalClientUserSessionPayload | null> {
  if (!token) return null;
  try {
    const key = new TextEncoder().encode(getOtpSigningSecret());
    const { payload } = await jwtVerify(token, key, {
      issuer: "lexverify-local-user",
    });
    if (
      payload.role !== "user" ||
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.sub,
      email: payload.email,
      fullName: typeof payload.fullName === "string" ? payload.fullName : null,
      avatarUrl: typeof payload.avatarUrl === "string" ? payload.avatarUrl : null,
    };
  } catch {
    return null;
  }
}

export function makeDefaultProfile(params: {
  userId: string;
  stateBarCouncil: string;
  barEnrollmentNumber: string;
  copNumber: string;
  yearOfEnrollment: number;
}): LawyerProfileRecord {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    user_id: params.userId,
    state_bar_council: params.stateBarCouncil,
    bar_enrollment_number: params.barEnrollmentNumber,
    cop_number: params.copNumber,
    year_of_enrollment: params.yearOfEnrollment,
    verification_status: "pending" as VerificationStatus,
    resubmission_count: 0,
    rejection_reason: null,
    suspension_reason: null,
    verified_at: null,
    verified_by: null,
    rejected_at: null,
    suspended_at: null,
    resubmitted_at: null,
    preferred_states: [] as string[],
    preferred_jurisdictions: [] as JurisdictionPair[],
    court_levels: ["High Court", "District Court"],
    case_categories: ["Civil Litigation", "Criminal Defense"],
    consultation_mode: "both",
    languages_spoken: ["English", "Hindi"],
    office_city: null,
    bio: null,
    avatar_storage_path: null,
    session_fee_inr: 2500,
    availability_days: ["Mon", "Tue", "Wed", "Thu", "Fri"],
    availability_slot: "Full Chamber Hours (10:00 AM – 06:00 PM)",
    education: null,
    rating: 4.8,
    clients_served: 250,
    created_at: now,
    updated_at: now,
  };
}
