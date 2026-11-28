import { Suspense } from "react";
import { Mail, Phone, ShieldOff } from "lucide-react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";
import { getSupportContact } from "@/lib/env";

async function SuspendedContent() {
  const context = await requireLawyerRouteAccess(["suspended"]);
  const support = getSupportContact();

  return (
    <>
      <PortalHeader
        authenticatedUser={context.user.full_name}
        barEnrollmentNumber={context.profile.bar_enrollment_number}
      />
      <main className="flex-1 px-6 py-12">
        <div className="mx-auto max-w-2xl rounded-[6px] border border-[#EAD5D2] bg-[#FFFFFF]">
          <div className="flex items-center justify-between border-b border-[#EAD5D2] bg-[#F9F1F0] px-6 py-4">
            <div className="flex items-center gap-2 text-[#8C3B32]">
              <ShieldOff className="h-4 w-4" />
              <MicroLabel className="text-[#8C3B32]">
                ACCOUNT SUSPENSION NOTICE
              </MicroLabel>
            </div>
            <StatusBadge status="suspended" />
          </div>

          <div className="p-6 space-y-5">
            <div>
              <h1 className="text-lg font-semibold text-[#18181B]">
                Counsel Chamber Access Suspended
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Advocate{" "}
                <span className="font-medium text-[#18181B]">
                  {context.user.full_name}
                </span>{" "}
                (<span className="font-mono">{context.profile.bar_enrollment_number}</span>
                ), your portal privileges have been temporarily suspended by the Registry.
              </p>
            </div>

            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4">
              <MicroLabel>RECORDED SUSPENSION REASON</MicroLabel>
              <p className="mt-1.5 text-sm leading-relaxed text-[#18181B]">
                {context.profile.suspension_reason ||
                  "Compliance verification audit pending resolution."}
              </p>
            </div>

            <div className="border-t border-[#E5E4E0] pt-4 space-y-2">
              <MicroLabel>COMPLIANCE & REINSTATEMENT DESK</MicroLabel>
              <div className="flex flex-col gap-2 text-xs text-[#18181B] sm:flex-row sm:gap-6">
                <a
                  href={`mailto:${support.email}`}
                  className="inline-flex items-center gap-1.5 text-[#2B5B84] hover:underline"
                >
                  <Mail className="h-3.5 w-3.5" />
                  {support.email}
                </a>
                <span className="inline-flex items-center gap-1.5 font-mono text-[#57534E]">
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
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
            LOADING ACCOUNT STATUS...
          </div>
        }
      >
        <SuspendedContent />
      </Suspense>
    </div>
  );
}
