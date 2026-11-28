import { NextRequest, NextResponse } from "next/server";
import { formatGeminiError } from "@/lib/ai/gemini";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { runCaseAiConversation } from "@/lib/cases/workspace";
import { aiPromptSchema } from "@/lib/validation/workspace";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    const body = await request.json().catch(() => null);
    const parsed = aiPromptSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid AI prompt." },
        { status: 400 }
      );
    }

    const result = await runCaseAiConversation({
      lawyerProfileId: auth.lawyerCtx.profile.id,
      caseId: auth.caseId,
      prompt: parsed.data.prompt,
      selectedDocumentIds: parsed.data.selectedDocumentIds,
      focusedDocumentName: parsed.data.focusedDocumentName,
    });

    if (!result) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
