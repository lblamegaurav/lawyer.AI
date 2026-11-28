import { Suspense } from "react";
import { redirect } from "next/navigation";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function ProfileRedirect() {
  await requireLawyerRouteAccess(["active"]);
  redirect("/dashboard?profile=open");
  return null;
}

export default function DashboardProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
          OPENING PROFILE MODAL...
        </div>
      }
    >
      <ProfileRedirect />
    </Suspense>
  );
}
