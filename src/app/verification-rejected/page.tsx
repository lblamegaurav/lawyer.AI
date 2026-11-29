import { Suspense } from "react";
import { connection } from "next/server";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { VerificationRejectedForm } from "@/components/lawyer/VerificationRejectedForm";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function RejectedContent() {
  await connection();
  const context = await requireLawyerRouteAccess(["rejected"]);
  return (
    <>
      <PortalHeader
        authenticatedUser={context.user.full_name}
        barEnrollmentNumber={context.profile.bar_enrollment_number}
      />
      <main className="flex-1 px-6 py-10">
        <VerificationRejectedForm context={context} />
      </main>
    </>
  );
}

export default function VerificationRejectedPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
            LOADING VERIFICATION STATUS...
          </div>
        }
      >
        <RejectedContent />
      </Suspense>
    </div>
  );
}
