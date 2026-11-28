import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { toggleCaseDocumentSelection } from "@/lib/cases/workspace";
import { toggleDocumentSelectionSchema } from "@/lib/validation/workspace";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const { id, docId } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    if (!z.string().uuid().safeParse(docId).success) {
      return NextResponse.json({ error: "Invalid document identifier." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = toggleDocumentSelectionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid selection payload." },
        { status: 400 }
      );
    }

    const updated = await toggleCaseDocumentSelection(
      auth.lawyerCtx.profile.id,
      auth.caseId,
      docId,
      parsed.data.selected_for_ai
    );
    if (!updated) {
      return NextResponse.json({ error: "Case document not found." }, { status: 404 });
    }

    return NextResponse.json({ document: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update document selection." },
      { status: 500 }
    );
  }
}
