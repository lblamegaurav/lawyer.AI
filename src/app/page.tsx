import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Scale, User } from "lucide-react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { MicroLabel } from "@/components/ui/MicroLabel";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";

async function PortalEntrySelector() {
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (clientUser) {
    redirect("/user");
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col justify-center py-8 sm:py-16">
      <div className="mb-8 space-y-2 text-center">
        <MicroLabel>PORTAL ACCESS</MicroLabel>
        <h1 className="text-2xl font-semibold tracking-tight text-[#18181B] sm:text-3xl">
          Select Your Workspace
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/user/login"
          className="group flex flex-col justify-between rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-6 transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8]/50"
        >
          <div className="space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] text-[#2B5B84]">
              <User className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <MicroLabel>01 / CITIZEN &amp; CLIENT</MicroLabel>
              <h2 className="mt-1 text-lg font-semibold text-[#18181B]">
                User Login
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Direct Google Authenticator sign-in. No PIN required.
              </p>
            </div>
          </div>

          <div className="mt-6 inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-4 py-2.5 text-xs font-medium text-[#18181B] transition-colors group-hover:border-[#2B5B84] group-hover:text-[#2B5B84]">
            Continue as User
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </Link>

        <Link
          href="/lawyer"
          className="group flex flex-col justify-between rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-6 transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8]/50"
        >
          <div className="space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] text-[#2B5B84]">
              <Scale className="h-5 w-5" strokeWidth={1.75} />
            </div>
            <div>
              <MicroLabel>02 / VERIFIED COUNSEL</MicroLabel>
              <h2 className="mt-1 text-lg font-semibold text-[#18181B]">
                Lawyer Login
              </h2>
              <p className="mt-1 text-xs text-[#57534E]">
                Bar Credential Sign In, Registration &amp; Case Ledger.
              </p>
            </div>
          </div>

          <div className="mt-6 inline-flex items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-4 py-2.5 text-xs font-medium text-[#FFFFFF] transition-colors group-hover:bg-[#22496A]">
            Continue as Lawyer
            <ArrowRight className="h-3.5 w-3.5" />
          </div>
        </Link>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <PortalHeader />
      <main className="flex-1 px-6 py-10">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-8 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
              INITIALIZING PORTAL...
            </div>
          }
        >
          <PortalEntrySelector />
        </Suspense>
      </main>
    </div>
  );
}
