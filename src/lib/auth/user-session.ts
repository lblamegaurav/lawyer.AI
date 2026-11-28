import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  LOCAL_USER_SESSION_COOKIE,
  verifyLocalClientUserJwt,
} from "@/lib/local-store/db";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";

export interface AuthenticatedClientUser {
  id: string;
  email: string;
  fullName: string | null;
  avatarUrl: string | null;
  provider: "google";
}

export async function getAuthenticatedClientUser(): Promise<AuthenticatedClientUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (!error && user) {
      // Ensure this auth user is NOT a lawyer account
      const adminClient = createSupabaseAdminClient();
      const { data: lawyerProfile } = await adminClient
        .from("lawyer_profiles")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle();

      if (lawyerProfile) {
        return null;
      }

      const fullName =
        (typeof user.user_metadata?.full_name === "string" &&
          user.user_metadata.full_name) ||
        (typeof user.user_metadata?.name === "string" && user.user_metadata.name) ||
        null;
      const avatarUrl =
        (typeof user.user_metadata?.avatar_url === "string" &&
          user.user_metadata.avatar_url) ||
        (typeof user.user_metadata?.picture === "string" &&
          user.user_metadata.picture) ||
        null;

      return {
        id: user.id,
        email: user.email ?? "",
        fullName,
        avatarUrl,
        provider: "google",
      };
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_USER_SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifyLocalClientUserJwt(token);
  if (!session) return null;

  return {
    id: session.userId,
    email: session.email,
    fullName: session.fullName,
    avatarUrl: session.avatarUrl,
    provider: "google",
  };
}

export async function requireClientUserRouteAccess(): Promise<AuthenticatedClientUser> {
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (!clientUser) {
    redirect("/user/login");
  }

  return clientUser;
}
