import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAuthenticatedLawyerContext } from "@/lib/auth/lawyer-session";
import { updateLawyerShowcaseCaseStatus } from "@/lib/cases/showcase";
import { showcaseStatusUpdateSchema } from "@/lib/validation/profile";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const lawyerCtx = await getAuthenticatedLawyerContext();
    if (!lawyerCtx) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (lawyerCtx.profile.verification_status !== "active") {
      return NextResponse.json(
        { error: "Case status updates require active verification." },
        { status: 403 }
      );
    }

    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid case identifier." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = showcaseStatusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid case status." },
        { status: 400 }
      );
    }

    const updated = await updateLawyerShowcaseCaseStatus(
      lawyerCtx.profile.id,
      id,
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
