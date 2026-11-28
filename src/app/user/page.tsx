import { Suspense } from "react";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { requireClientUserRouteAccess } from "@/lib/auth/user-session";

async function UserBlankWorkspace() {
  const user = await requireClientUserRouteAccess();

  return (
    <>
      <PortalHeader
        authenticatedUser={user.fullName || user.email}
        barEnrollmentNumber={user.fullName ? user.email : null}
      />
      <main className="flex-1 bg-[#F9F8F6]" aria-label="User Workspace" />
    </>
  );
}

export default function UserHomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] font-mono text-xs uppercase tracking-[0.12em] text-[#57534E]">
            LOADING...
          </div>
        }
      >
        <UserBlankWorkspace />
      </Suspense>
    </div>
  );
}
