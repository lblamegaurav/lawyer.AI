import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { UserGoogleLoginCard } from "@/components/auth/UserGoogleLoginCard";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";

async function UserLoginContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  await connection();
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (clientUser) {
    redirect("/user");
  }

  const params = await searchParams;
  return <UserGoogleLoginCard errorCode={params.error ?? null} />;
}

export default function UserLoginPage(props: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <PortalHeader portalLabel="Client Portal" />
      <main className="flex-1 px-6 py-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-md rounded-xl border border-border-warm bg-surface-white p-8 text-xs font-medium text-ink-muted">
              Loading sign in...
            </div>
          }
        >
          <UserLoginContent searchParams={props.searchParams} />
        </Suspense>
      </main>
    </div>
  );
}
