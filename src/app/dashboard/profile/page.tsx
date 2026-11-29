import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";

async function ProfileRedirect() {
  await connection();
  await requireLawyerRouteAccess(["active"]);
  redirect("/dashboard?profile=open");
  return null;
}

export default function DashboardProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
          OPENING PROFILE MODAL...
        </div>
      }
    >
      <ProfileRedirect />
    </Suspense>
  );
}
