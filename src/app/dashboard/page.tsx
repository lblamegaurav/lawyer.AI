import { Suspense } from "react";
import { connection } from "next/server";
import { VerifiedDashboardClient } from "@/components/lawyer/VerifiedDashboardClient";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";

async function VerifiedDashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ profile?: string }>;
}) {
  await connection();
  const context = await requireLawyerRouteAccess(["active"]);
  const [cases, params] = await Promise.all([
    getLawyerShowcaseCases(context.profile.id),
    searchParams,
  ]);

  return (
    <VerifiedDashboardClient
      initialContext={context}
      initialCases={cases}
      initialOpenProfile={params.profile === "open"}
    />
  );
}

export default function DashboardPage(props: {
  searchParams: Promise<{ profile?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
          LOADING CASE LEDGER...
        </div>
      }
    >
      <VerifiedDashboardContent searchParams={props.searchParams} />
    </Suspense>
  );
}
