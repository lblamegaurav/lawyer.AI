import { Suspense } from "react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { DashboardSidebar } from "@/components/lawyer/DashboardSidebar";
import { EditProfileForm } from "@/components/lawyer/EditProfileForm";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function EditProfileContent() {
  const context = await requireLawyerRouteAccess(["active"]);

  return (
    <>
      <PortalHeader
        authenticatedUser={context.user.full_name}
        barEnrollmentNumber={context.profile.bar_enrollment_number}
      />

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col lg:flex-row">
        <DashboardSidebar
          barEnrollmentNumber={context.profile.bar_enrollment_number}
          stateBarCouncil={context.profile.state_bar_council}
        />

        <main className="flex-1 p-6 lg:p-8 space-y-6">
          <div className="border-b border-[#E5E4E0] pb-4">
            <MicroLabel>COUNSEL PROFILE & PRACTICE SETTINGS</MicroLabel>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#18181B]">
              Edit Practice Preferences
            </h1>
            <p className="mt-1 text-xs text-[#57534E]">
              Your verified Bar Council credentials are permanently locked. Update your
              court jurisdictions, practice tiers, case categories, and bio below.
            </p>
          </div>

          <EditProfileForm context={context} />
        </main>
      </div>
    </>
  );
}

export default function DashboardProfilePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Suspense
        fallback={
          <div className="p-10 font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
            LOADING PROFILE CONFIGURATION...
          </div>
        }
      >
        <EditProfileContent />
      </Suspense>
    </div>
  );
}
