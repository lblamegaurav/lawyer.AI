import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { ArrowLeft } from "lucide-react";
import { AuthPalette } from "@/components/auth/AuthPalette";
import { PortalHeader } from "@/components/ui/PortalHeader";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";

async function LawyerPortalGate() {
  await connection();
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
        className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink-black"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back
      </Link>
      <AuthPalette />
    </div>
  );
}

export default function LawyerAuthPage() {
  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <PortalHeader portalLabel="Lawyer Portal" />
      <main className="flex-1 px-6 py-10 sm:py-12">
        <Suspense
          fallback={
            <div className="mx-auto max-w-2xl rounded-xl border border-border-warm bg-surface-white p-8 text-xs font-medium text-ink-muted">
              Loading Lawyer Portal...
            </div>
          }
        >
          <LawyerPortalGate />
        </Suspense>
      </main>
    </div>
  );
}
