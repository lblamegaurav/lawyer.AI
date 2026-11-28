import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";

async function AdminDashboardWrapper() {
  const session = await requireAdminSessionFromRequest();
  if (!session) {
    redirect("/admin");
  }
  return <AdminDashboardClient adminEmail={session.sub} />;
}

export default function AdminDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
          LOADING VERIFICATION CONSOLE...
        </div>
      }
    >
      <AdminDashboardWrapper />
    </Suspense>
  );
}
