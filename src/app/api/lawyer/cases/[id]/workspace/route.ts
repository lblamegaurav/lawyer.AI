import { NextRequest, NextResponse } from "next/server";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { applyWorkspaceMutation } from "@/lib/cases/workspace";
import { workspaceMutationSchema } from "@/lib/validation/workspace";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = workspaceMutationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid workspace action payload." },
        { status: 400 }
      );
    }

    const displayName = /^adv\.?\s/i.test(auth.lawyerCtx.user.full_name)
      ? auth.lawyerCtx.user.full_name
      : `Adv. ${auth.lawyerCtx.user.full_name}`;

    const workspace = await applyWorkspaceMutation(
      auth.lawyerCtx.profile.id,
      auth.caseId,
      displayName,
      parsed.data
    );

    if (!workspace) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    return NextResponse.json({ workspace });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update workspace." },
      { status: 500 }
    );
  }
}
