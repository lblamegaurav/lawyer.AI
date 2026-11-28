import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthPalette } from "@/components/auth/AuthPalette";
import { PortalHeader } from "@/components/ui/PortalHeader";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";

async function HomeAuthGate() {
  const context = await getAuthenticatedLawyerContext();
  if (context) {
    redirect(getStatusRedirectPath(context.profile.verification_status));
  }
  return <AuthPalette />;
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <PortalHeader />
      <main className="flex-1 px-6 py-10 sm:py-14">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-8 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
              INITIALIZING COUNSEL PORTAL...
            </div>
          }
        >
          <HomeAuthGate />
        </Suspense>
      </main>
    </div>
  );
}
