import { Suspense } from "react";
import { connection } from "next/server";
import { requireClientUserRouteAccess } from "@/lib/auth/user-session";
import { getClientUserCases, listVerifiedLawyersForUser } from "@/lib/user/portal";
import { UserPortalClient } from "@/components/user/UserPortalClient";

async function ClientDashboardLoader() {
  await connection();
  const user = await requireClientUserRouteAccess();
  const [cases, verifiedLawyers] = await Promise.all([
    getClientUserCases(user.id),
    listVerifiedLawyersForUser(),
  ]);

  return (
    <UserPortalClient
      user={user}
      initialCases={cases}
      verifiedLawyers={verifiedLawyers}
    />
  );
}

export default function ClientDashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-offwhite text-xs font-medium text-ink-muted">
          Loading client dashboard...
        </div>
      }
    >
      <ClientDashboardLoader />
    </Suspense>
  );
}
