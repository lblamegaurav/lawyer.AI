import { Suspense } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Lock, MapPin } from "lucide-react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { DashboardSidebar } from "@/components/lawyer/DashboardSidebar";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function VerifiedDashboardContent() {
  const context = await requireLawyerRouteAccess(["active"]);
  const { user, profile } = context;
  const yearsExperience = Math.max(
    0,
    new Date().getFullYear() - profile.year_of_enrollment
  );

  return (
    <>
      <PortalHeader
        authenticatedUser={user.full_name}
        barEnrollmentNumber={profile.bar_enrollment_number}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col lg:flex-row">
        <DashboardSidebar
          barEnrollmentNumber={profile.bar_enrollment_number}
          stateBarCouncil={profile.state_bar_council}
        />

        <main className="flex-1 p-6 lg:p-8 space-y-6">
          <div className="flex flex-col justify-between gap-4 border-b border-[#E5E4E0] pb-5 sm:flex-row sm:items-end">
            <div>
              <MicroLabel>VERIFIED COUNSEL WORKSPACE</MicroLabel>
              <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B]">
                {user.full_name}
              </h1>
              <p className="mt-0.5 font-mono text-xs text-[#57534E]">
                {profile.bar_enrollment_number} · COP {profile.cop_number}
              </p>
            </div>
            <StatusBadge status="active" />
          </div>

          {/* Summary Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
              <MicroLabel>EXPERIENCE TENURE</MicroLabel>
              <div className="mt-2 font-mono text-xl font-semibold text-[#18181B]">
                {yearsExperience} {yearsExperience === 1 ? "Year" : "Years"}
              </div>
              <div className="mt-1 text-xs text-[#57534E]">
                Bar Enrolled {profile.year_of_enrollment}
              </div>
            </div>

            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
              <MicroLabel>SELECTED JURISDICTIONS</MicroLabel>
              <div className="mt-2 font-mono text-xl font-semibold text-[#18181B]">
                {profile.preferred_jurisdictions.length} Courts
              </div>
              <div className="mt-1 text-xs text-[#57534E]">
                Across {profile.preferred_states.length} state(s)
              </div>
            </div>

            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
              <MicroLabel>PRACTICE AREAS</MicroLabel>
              <div className="mt-2 font-mono text-xl font-semibold text-[#18181B]">
                {profile.case_categories.length} Categories
              </div>
              <div className="mt-1 text-xs text-[#57534E]">
                {profile.office_city
                  ? `Chambers in ${profile.office_city}`
                  : "Complete profile details"}
              </div>
            </div>
          </div>

          {/* Locked Credentials + Practice Snapshot */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E5E4E0] pb-3">
                <div className="flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-[#2D5A3C]" />
                  <MicroLabel>VERIFIED BAR CREDENTIALS (READ-ONLY)</MicroLabel>
                </div>
                <CheckCircle2 className="h-4 w-4 text-[#2D5A3C]" />
              </div>

              <dl className="space-y-2.5 text-xs">
                <div className="flex justify-between gap-4 border-b border-[#F2F1ED] pb-2">
                  <dt className="text-[#57534E]">State Bar Council</dt>
                  <dd className="text-right font-medium text-[#18181B]">
                    {profile.state_bar_council}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#F2F1ED] pb-2">
                  <dt className="text-[#57534E]">Bar Enrollment ID</dt>
                  <dd className="font-mono font-semibold text-[#18181B]">
                    {profile.bar_enrollment_number}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#F2F1ED] pb-2">
                  <dt className="text-[#57534E]">AIBE / COP Number</dt>
                  <dd className="font-mono text-[#18181B]">{profile.cop_number}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#57534E]">Verified On</dt>
                  <dd className="font-mono text-[#18181B]">
                    {profile.verified_at
                      ? new Date(profile.verified_at).toLocaleDateString("en-IN", {
                          day: "2-digit",
                          month: "short",
                          year: "numeric",
                        })
                      : "Verified"}
                  </dd>
                </div>
              </dl>
            </section>

            <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-[#E5E4E0] pb-3">
                  <MicroLabel>CHAMBER PRACTICE CONFIGURATION</MicroLabel>
                  <MapPin className="h-3.5 w-3.5 text-[#2B5B84]" />
                </div>

                {profile.case_categories.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {profile.case_categories.map((cat) => (
                      <span
                        key={cat}
                        className="rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] px-2.5 py-1 text-[11px] font-medium text-[#2B5B84]"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs leading-relaxed text-[#57534E]">
                    Configure your preferred court jurisdictions, case categories,
                    languages, and chamber bio to complete your verified profile.
                  </p>
                )}

                {profile.preferred_jurisdictions.length > 0 && (
                  <div className="space-y-1">
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                      ACTIVE APPEARANCE COURTS
                    </div>
                    <p className="text-xs text-[#18181B]">
                      {profile.preferred_jurisdictions
                        .slice(0, 4)
                        .map((j) => `${j.court} (${j.state})`)
                        .join(" · ")}
                      {profile.preferred_jurisdictions.length > 4
                        ? ` +${profile.preferred_jurisdictions.length - 4} more`
                        : ""}
                    </p>
                  </div>
                )}
              </div>

              <Link
                href="/dashboard/profile"
                className="inline-flex items-center justify-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A]"
              >
                Manage Practice Profile & Jurisdictions
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </section>
          </div>
        </main>
      </div>
    </>
  );
}

export default function DashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
            LOADING COUNSEL WORKSPACE...
          </div>
        }
      >
        <VerifiedDashboardContent />
      </Suspense>
    </div>
  );
}
