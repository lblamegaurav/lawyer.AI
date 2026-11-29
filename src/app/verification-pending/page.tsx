import { Suspense } from "react";
import { connection } from "next/server";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { VerificationPendingDossier } from "@/components/lawyer/VerificationPendingDossier";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function PendingContent() {
  await connection();
  const context = await requireLawyerRouteAccess(["pending"]);
  return (
    <>
      <PortalHeader
        authenticatedUser={context.user.full_name}
        barEnrollmentNumber={context.profile.bar_enrollment_number}
      />
      <main className="flex-1 px-6 py-10">
        <VerificationPendingDossier context={context} />
      </main>
    </>
  );
}

export default function VerificationPendingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
            LOADING ARCHIVAL DOSSIER...
          </div>
        }
      >
        <PendingContent />
      </Suspense>
    </div>
  );
}
