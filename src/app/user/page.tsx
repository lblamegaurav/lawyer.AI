import { Suspense } from "react";
import { requireClientUserRouteAccess } from "@/lib/auth/user-session";
import { getClientUserCases, listVerifiedLawyersForUser } from "@/lib/user/portal";
import { UserPortalClient } from "@/components/user/UserPortalClient";

async function UserPortalContent() {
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

export default function UserHomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-offwhite text-xs font-medium text-ink-muted">
          Loading workspace...
        </div>
      }
    >
      <UserPortalContent />
    </Suspense>
  );
}
