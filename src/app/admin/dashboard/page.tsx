import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminDashboardClient } from "@/components/admin/AdminDashboardClient";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";

async function AdminDashboardWrapper() {
  await connection();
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
        <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
          LOADING VERIFICATION CONSOLE...
        </div>
      }
    >
      <AdminDashboardWrapper />
    </Suspense>
  );
}
