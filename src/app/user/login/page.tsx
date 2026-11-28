import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { UserGoogleLoginCard } from "@/components/auth/UserGoogleLoginCard";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";
import {
  isDevOtpPreviewEnabled,
  isGoogleOAuthConfigured,
  isSupabaseConfigured,
} from "@/lib/env";

async function UserLoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (clientUser) {
    redirect("/user");
  }

  const params = await searchParams;
  const oauthEnabled = isSupabaseConfigured() || isGoogleOAuthConfigured();
  const localPreviewEnabled = !oauthEnabled && isDevOtpPreviewEnabled();

  return (
    <UserGoogleLoginCard
      oauthEnabled={oauthEnabled}
      localPreviewEnabled={localPreviewEnabled}
      initialError={
        params.error
          ? "Google sign-in could not be completed. Please try again."
          : null
      }
    />
  );
}

export default function UserLoginPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <PortalHeader />
      <main className="flex-1 px-6 py-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-md rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-8 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
              LOADING USER SIGN IN...
            </div>
          }
        >
          <UserLoginContent searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
