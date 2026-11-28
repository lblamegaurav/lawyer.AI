import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { formatGeminiError } from "@/lib/ai/gemini";
import { getAuthenticatedLawyerContext } from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";
import { triggerCaseAutoSynthesis } from "@/lib/cases/ai-synthesis";
import { getCaseWorkspaceBundle } from "@/lib/cases/workspace";
import { getClientCaseById } from "@/lib/user/portal";

const synthesizeBodySchema = z.object({
  caseId: z.string().uuid("Valid caseId is required."),
});

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const parsed = synthesizeBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid synthesis request." },
        { status: 400 }
      );
    }

    const { caseId } = parsed.data;

    // Enforce strict caller identity & ownership
    const lawyerCtx = await getAuthenticatedLawyerContext();
    if (lawyerCtx && lawyerCtx.profile.verification_status === "active") {
      const owned = await getCaseWorkspaceBundle(lawyerCtx.profile.id, caseId);
      if (!owned) {
        return NextResponse.json({ error: "Case not found." }, { status: 404 });
      }
      const res = await triggerCaseAutoSynthesis(caseId);
      return NextResponse.json({ role: "lawyer", ...(res ?? {}) });
    }

    const clientUser = await getAuthenticatedClientUser();
    if (clientUser) {
      const owned = await getClientCaseById(clientUser.id, caseId);
      if (!owned) {
        return NextResponse.json({ error: "Case not found." }, { status: 404 });
      }
      const res = await triggerCaseAutoSynthesis(caseId);
      return NextResponse.json({ role: "client", ...(res ?? {}) });
    }

    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  } catch (err) {
    return NextResponse.json(
      { error: formatGeminiError(err) },
      { status: 500 }
    );
  }
}
