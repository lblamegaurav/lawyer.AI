import { NextResponse } from "next/server";
import { z } from "zod";
import {
  getAuthenticatedLawyerContext,
  type LawyerContext,
} from "@/lib/auth/lawyer-session";

export type AuthorizedCaseContext =
  | { ok: true; lawyerCtx: LawyerContext; caseId: string }
  | { ok: false; response: NextResponse };

export async function authorizeActiveLawyerForCase(
  caseId: string
): Promise<AuthorizedCaseContext> {
  const lawyerCtx = await getAuthenticatedLawyerContext();
  if (!lawyerCtx) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Authentication required." }, { status: 401 }),
    };
  }

  if (lawyerCtx.profile.verification_status !== "active") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Case workspace is restricted to verified active advocates." },
        { status: 403 }
      ),
    };
  }

  if (!z.string().uuid().safeParse(caseId).success) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid case identifier." }, { status: 400 }),
    };
  }

  return { ok: true, lawyerCtx, caseId };
}
