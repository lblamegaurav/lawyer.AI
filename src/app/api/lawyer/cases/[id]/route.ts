import { NextRequest, NextResponse } from "next/server";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { updateLawyerShowcaseCaseStatus } from "@/lib/cases/showcase";
import { getCaseWorkspaceBundle } from "@/lib/cases/workspace";
import { showcaseStatusUpdateSchema } from "@/lib/validation/profile";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    const bundle = await getCaseWorkspaceBundle(auth.lawyerCtx.profile.id, auth.caseId);
    if (!bundle) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    return NextResponse.json(bundle);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load case workspace." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = showcaseStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid case status." },
        { status: 400 }
      );
    }

    const updated = await updateLawyerShowcaseCaseStatus(
      auth.lawyerCtx.profile.id,
      auth.caseId,
      parsed.data.status
    );

    if (!updated) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    return NextResponse.json({ caseItem: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update case status." },
      { status: 500 }
    );
  }
}
