import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthPalette } from "@/components/auth/AuthPalette";
import { PortalHeader } from "@/components/ui/PortalHeader";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";

async function LawyerPortalGate() {
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (clientUser) {
    redirect("/user");
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-5">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Portal Selection
      </Link>
      <AuthPalette />
    </div>
  );
}

export default function LawyerAuthPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <PortalHeader />
      <main className="flex-1 px-6 py-10 sm:py-12">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-8 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
              INITIALIZING COUNSEL PORTAL...
            </div>
          }
        >
          <LawyerPortalGate />
        </Suspense>
      </main>
    </div>
  );
}
