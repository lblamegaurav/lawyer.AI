import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatGeminiError } from "@/lib/ai/gemini";
import { getAuthenticatedLawyerContext } from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";
import { runCaseAiConversation } from "@/lib/cases/workspace";
import { runClientAskAi } from "@/lib/user/portal";

const unifiedAiChatSchema = z.object({
  caseId: z.string().uuid().optional(),
  prompt: z.string().trim().min(1).max(50000).optional(),
  message: z.string().trim().min(1).max(50000).optional(),
  selectedDocumentIds: z.array(z.string().uuid()).max(100).optional(),
  focusedDocumentName: z.string().trim().max(240).optional(),
  documentId: z.string().uuid().optional(),
  conversationId: z.string().uuid().optional(),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = unifiedAiChatSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid AI chat payload." },
        { status: 400 }
      );
    }

    const text = (parsed.data.prompt ?? parsed.data.message ?? "").trim();
    if (!text) {
      return NextResponse.json(
        { error: "Prompt or message cannot be empty." },
        { status: 400 }
      );
    }

    // 1. Verified Lawyer AI Talk (strictly owned case)
    const lawyerCtx = await getAuthenticatedLawyerContext();
    if (lawyerCtx && lawyerCtx.profile.verification_status === "active") {
      if (!parsed.data.caseId) {
        return NextResponse.json(
          { error: "caseId is required for lawyer AI chat." },
          { status: 400 }
        );
      }
      const result = await runCaseAiConversation({
        lawyerProfileId: lawyerCtx.profile.id,
        caseId: parsed.data.caseId,
        prompt: text,
        selectedDocumentIds: parsed.data.selectedDocumentIds,
        focusedDocumentName: parsed.data.focusedDocumentName,
      });
      if (!result) {
        return NextResponse.json({ error: "Case not found." }, { status: 404 });
      }
      return NextResponse.json({ role: "lawyer", ...result });
    }

    // 2. Client Case AI (strictly scoped to non-private records & owned case)
    const clientUser = await getAuthenticatedClientUser();
    if (clientUser) {
      const result = await runClientAskAi({
        clientUser,
        conversationId: parsed.data.conversationId,
        message: text,
        caseId: parsed.data.caseId,
        documentId: parsed.data.documentId,
      });
      return NextResponse.json({ role: "client", ...result });
    }

    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
