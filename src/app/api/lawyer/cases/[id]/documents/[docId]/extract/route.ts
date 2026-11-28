import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { extractOwnedCaseDocument } from "@/lib/cases/workspace";
import { formatGeminiError } from "@/lib/ai/gemini";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const { id, docId } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    if (!z.string().uuid().safeParse(docId).success) {
      return NextResponse.json({ error: "Invalid document identifier." }, { status: 400 });
    }

    const document = await extractOwnedCaseDocument({
      lawyerProfileId: auth.lawyerCtx.profile.id,
      caseId: auth.caseId,
      docId,
    });

    if (!document) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    return NextResponse.json({ document });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
