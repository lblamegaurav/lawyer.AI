import { Suspense } from "react";
import { connection } from "next/server";
import { requireClientUserRouteAccess } from "@/lib/auth/user-session";
import { getClientUserCases, listClientAiConversations } from "@/lib/user/portal";
import { UserAskAiClient } from "@/components/user/UserAskAiClient";

async function UserAskAiContent() {
  await connection();
  const user = await requireClientUserRouteAccess();
  const [cases, conversations] = await Promise.all([
    getClientUserCases(user.id),
    listClientAiConversations(user.id),
  ]);

  return (
    <UserAskAiClient
      user={user}
      cases={cases}
      initialConversations={conversations}
    />
  );
}

export default function UserAskAiPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-offwhite text-xs font-medium text-ink-muted">
          Loading Ask AI...
        </div>
      }
    >
      <UserAskAiContent />
    </Suspense>
  );
}
