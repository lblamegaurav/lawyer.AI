import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { z } from "zod";
import { requireLawyerRouteAccess } from "@/lib/auth/lawyer-session";
import { getCaseWorkspaceBundle } from "@/lib/cases/workspace";
import { CaseWorkspaceClient } from "@/components/lawyer/workspace/CaseWorkspaceClient";

async function CaseWorkspaceContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const [context, resolvedParams] = await Promise.all([
    requireLawyerRouteAccess(["active"]),
    params,
  ]);

  if (!z.string().uuid().safeParse(resolvedParams.id).success) {
    notFound();
  }

  // Strict ownership check inside getCaseWorkspaceBundle:
  // requires case.lawyer_profile_id === context.profile.id
  const bundle = await getCaseWorkspaceBundle(context.profile.id, resolvedParams.id);
  if (!bundle) {
    notFound();
  }

  return (
    <CaseWorkspaceClient
      initialContext={context}
      initialCase={bundle.caseItem}
      initialDocuments={bundle.documents}
      initialWorkspace={bundle.workspace}
    />
  );
}

export default function CaseWorkspacePage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] font-mono text-xs uppercase tracking-[0.12em] text-[#6e5d53]">
          LOADING CASE WORKSPACE...
        </div>
      }
    >
      <CaseWorkspaceContent params={props.params} />
    </Suspense>
  );
}
