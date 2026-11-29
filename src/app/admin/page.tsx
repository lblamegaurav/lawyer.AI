import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AdminLoginGate } from "@/components/admin/AdminLoginGate";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";

async function AdminGateWrapper() {
  await connection();
  const session = await requireAdminSessionFromRequest();
  if (session) {
    redirect("/admin/dashboard");
  }
  return <AdminLoginGate />;
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
          INITIALIZING SECURITY GATE...
        </div>
      }
    >
      <AdminGateWrapper />
    </Suspense>
  );
}
