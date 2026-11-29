import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import {
  LOCAL_LAWYER_SESSION_COOKIE,
  LOCAL_USER_SESSION_COOKIE,
  readLocalDb,
  verifyLocalClientUserJwt,
  verifyLocalLawyerSessionJwt,
} from "@/lib/local-store/db";
import { syncLocalDbFromBrowserCookies } from "@/lib/local-store/browser-sync";

export type VerificationStatus = "pending" | "active" | "rejected" | "suspended";
export type CaseShowcaseStatus = "new_inquiry" | "active" | "closed";

export interface JurisdictionPair {
  state: string;
  court: string;
}

export interface LawyerUserRecord {
  id: string;
  full_name: string;
  email: string;
  mobile_number: string;
  role: "lawyer";
  email_verified: boolean;
  mobile_verified: boolean;
  created_at: string;
}

export interface LawyerProfileRecord {
  id: string;
  user_id: string;
  state_bar_council: string;
  bar_enrollment_number: string;
  cop_number: string;
  year_of_enrollment: number;
  verification_status: VerificationStatus;
  resubmission_count: number;
  rejection_reason: string | null;
  suspension_reason: string | null;
  verified_at: string | null;
  verified_by: string | null;
  rejected_at: string | null;
  suspended_at: string | null;
  resubmitted_at: string | null;
  preferred_states: string[];
  preferred_jurisdictions: JurisdictionPair[];
  court_levels: string[];
  case_categories: string[];
  consultation_mode: "in_person" | "video" | "both" | null;
  languages_spoken: string[];
  office_city: string | null;
  bio: string | null;
  avatar_storage_path?: string | null;
  session_fee_inr?: number | null;
  availability_days?: string[];
  availability_slot?: string | null;
  education?: string | null;
  rating?: number;
  clients_served?: number;
  created_at: string;
  updated_at: string;
}

export interface LawyerDocumentMeta {
  id: string;
  document_type: "bar_certificate" | "govt_id";
  original_filename: string;
  mime_type: "application/pdf" | "image/jpeg" | "image/png";
  file_size_bytes: number;
  uploaded_at: string;
}

export interface CaseShowcaseRecord {
  id: string;
  lawyer_profile_id: string | null;
  client_user_id?: string | null;
  case_ref: string;
  title: string;
  client_name: string;
  client_city: string;
  practice_area: string;
  received_at: string;
  court_level: string;
  status: CaseShowcaseStatus;
  summary: string;
  key_facts: string[];
  intake_answers?: Array<{ question: string; answer: string }>;
  is_showcase: boolean;
  created_at: string;
  updated_at: string;
}

export interface LawyerContext {
  user: LawyerUserRecord;
  profile: LawyerProfileRecord;
  documents: LawyerDocumentMeta[];
}

export function getStatusRedirectPath(status: VerificationStatus): string {
  switch (status) {
    case "active":
      return "/dashboard";
    case "pending":
      return "/verification-pending";
    case "rejected":
      return "/verification-rejected";
    case "suspended":
      return "/account-suspended";
  }
}

export async function getAuthenticatedLawyerUserId(): Promise<string | null> {
  if (!isSupabaseConfigured()) {
    const cookieStore = await cookies();
    const token = cookieStore.get(LOCAL_LAWYER_SESSION_COOKIE)?.value;
    if (!token) return null;
    const session = await verifyLocalLawyerSessionJwt(token);
    return session?.userId ?? null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user: authUser },
    error,
  } = await supabase.auth.getUser();

  if (error || !authUser) {
    return null;
  }
  return authUser.id;
}

export async function getAuthenticatedLawyerContext(): Promise<LawyerContext | null> {
  const userId = await getAuthenticatedLawyerUserId();
  if (!userId) return null;

  if (!isSupabaseConfigured()) {
    await syncLocalDbFromBrowserCookies(userId);
    const db = await readLocalDb();
    const userRow = db.users.find((u) => u.id === userId);
    const profileRow = db.lawyer_profiles.find((p) => p.user_id === userId);
    if (!userRow || !profileRow) return null;

    const docs = db.lawyer_documents
      .filter((d) => d.user_id === userId && d.is_current)
      .map((d) => ({
        id: d.id,
        document_type: d.document_type,
        original_filename: d.original_filename,
        mime_type: d.mime_type,
        file_size_bytes: d.file_size_bytes,
        uploaded_at: d.uploaded_at,
      }));

    return {
      user: {
        id: userRow.id,
        full_name: userRow.full_name,
        email: userRow.email,
        mobile_number: userRow.mobile_number,
        role: userRow.role,
        email_verified: userRow.email_verified,
        mobile_verified: userRow.mobile_verified,
        created_at: userRow.created_at,
      },
      profile: profileRow,
      documents: docs,
    };
  }

  const adminClient = createSupabaseAdminClient();
  const [userRes, profileRes, docsRes] = await Promise.all([
    adminClient
      .from("users")
      .select(
        "id, full_name, email, mobile_number, role, email_verified, mobile_verified, created_at"
      )
      .eq("id", userId)
      .single(),
    adminClient
      .from("lawyer_profiles")
      .select("*")
      .eq("user_id", userId)
      .single(),
    adminClient
      .from("lawyer_documents")
      .select("id, document_type, original_filename, mime_type, file_size_bytes, uploaded_at")
      .eq("user_id", userId)
      .eq("is_current", true)
      .order("uploaded_at", { ascending: false }),
  ]);

  if (userRes.error || !userRes.data || profileRes.error || !profileRes.data) {
    return null;
  }

  return {
    user: userRes.data as LawyerUserRecord,
    profile: profileRes.data as LawyerProfileRecord,
    documents: (docsRes.data ?? []) as LawyerDocumentMeta[],
  };
}

export async function requireLawyerRouteAccess(
  allowedStatuses: VerificationStatus[]
): Promise<LawyerContext> {
  const context = await getAuthenticatedLawyerContext();
  if (!context) {
    if (!isSupabaseConfigured()) {
      const cookieStore = await cookies();
      const userToken = cookieStore.get(LOCAL_USER_SESSION_COOKIE)?.value;
      if (userToken && (await verifyLocalClientUserJwt(userToken))) {
        redirect("/user");
      }
    } else {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/user");
      }
    }
    redirect("/lawyer");
  }

  if (!allowedStatuses.includes(context.profile.verification_status)) {
    redirect(getStatusRedirectPath(context.profile.verification_status));
  }

  return context;
}
