import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireClientUserRouteAccess } from "@/lib/auth/user-session";
import { getClientCaseById } from "@/lib/user/portal";
import { ClientCaseWorkspaceClient } from "@/components/user/ClientCaseWorkspaceClient";

async function ClientCaseWorkspaceLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [user, resolvedParams] = await Promise.all([
    requireClientUserRouteAccess(),
    params,
  ]);
  if (!z.string().uuid().safeParse(resolvedParams.id).success) {
    notFound();
  }

  const caseItem = await getClientCaseById(user.id, resolvedParams.id);
  if (!caseItem) {
    notFound();
  }

  return (
    <ClientCaseWorkspaceClient
      user={user}
      initialCase={caseItem}
      backHref="/client/dashboard"
    />
  );
}

export default function ClientCaseWorkspacePage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-offwhite text-xs font-medium text-ink-muted">
          Loading case room...
        </div>
      }
    >
      <ClientCaseWorkspaceLoader params={props.params} />
    </Suspense>
  );
}
