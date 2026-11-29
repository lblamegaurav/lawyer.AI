import { Suspense } from "react";
import { connection } from "next/server";
import { Mail, Phone, ShieldOff } from "lucide-react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";
import { getSupportContact } from "@/lib/env";

async function SuspendedContent() {
  await connection();
  const context = await requireLawyerRouteAccess(["suspended"]);
  const support = getSupportContact();

  return (
    <>
      <PortalHeader
        authenticatedUser={context.user.full_name}
        barEnrollmentNumber={context.profile.bar_enrollment_number}
      />
      <main className="flex-1 px-6 py-12">
        <div className="mx-auto max-w-2xl rounded-xl border border-[#fecaca] bg-[#ffffff]">
          <div className="flex items-center justify-between border-b border-[#fecaca] bg-[#fef2f2] px-6 py-4">
            <div className="flex items-center gap-2 text-[#991b1b]">
              <ShieldOff className="h-4 w-4" />
              <MicroLabel className="text-[#991b1b]">
                ACCOUNT SUSPENSION NOTICE
              </MicroLabel>
            </div>
            <StatusBadge status="suspended" />
          </div>

          <div className="p-6 space-y-5">
            <div>
              <h1 className="text-lg font-semibold text-[#14110f]">
                Counsel Chamber Access Suspended
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#6e5d53]">
                Advocate{" "}
                <span className="font-medium text-[#14110f]">
                  {context.user.full_name}
                </span>{" "}
                (<span className="font-mono">{context.profile.bar_enrollment_number}</span>
                ), your portal privileges have been temporarily suspended by the Registry.
              </p>
            </div>

            <div className="rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-4">
              <MicroLabel>RECORDED SUSPENSION REASON</MicroLabel>
              <p className="mt-1.5 text-sm leading-relaxed text-[#14110f]">
                {context.profile.suspension_reason ||
                  "Compliance verification audit pending resolution."}
              </p>
            </div>

            <div className="border-t border-[#dfd7ca] pt-4 space-y-2">
              <MicroLabel>COMPLIANCE & REINSTATEMENT DESK</MicroLabel>
              <div className="flex flex-col gap-2 text-xs text-[#14110f] sm:flex-row sm:gap-6">
                <a
                  href={`mailto:${support.email}`}
                  className="inline-flex items-center gap-1.5 text-[#2c1e16] hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {support.email}
                </a>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#6e5d53]">
                  <Phone className="h-3.5 w-3.5" />
                  {support.phone}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </>
  );
}

export default function AccountSuspendedPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
            LOADING ACCOUNT STATUS...
          </div>
        }
      >
        <SuspendedContent />
      </Suspense>
    </div>
  );
}
