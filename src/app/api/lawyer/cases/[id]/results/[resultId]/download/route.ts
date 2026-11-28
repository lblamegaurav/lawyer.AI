import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { getCaseWorkspaceBundle } from "@/lib/cases/workspace";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; resultId: string }> }
) {
  try {
    const { id, resultId } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    if (!z.string().uuid().safeParse(resultId).success) {
      return NextResponse.json({ error: "Invalid order identifier." }, { status: 400 });
    }

    const bundle = await getCaseWorkspaceBundle(auth.lawyerCtx.profile.id, auth.caseId);
    if (!bundle) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    const order = bundle.workspace.results.find((r) => r.id === resultId);
    if (!order) {
      return NextResponse.json({ error: "Order record not found." }, { status: 404 });
    }

    const textCopy = [
      "================================================================================",
      "LEXVERIFY ARCHIVAL ORDER COPY · CERTIFIED DIGITAL TRANSCRIPT",
      "================================================================================",
      `CASE REFERENCE : ${bundle.caseItem.case_ref}`,
      `MATTER TITLE   : ${bundle.caseItem.title}`,
      `CLIENT         : ${bundle.caseItem.client_name} (${bundle.caseItem.client_city})`,
      `COUNSEL        : ${auth.lawyerCtx.user.full_name} (${auth.lawyerCtx.profile.bar_enrollment_number})`,
      "--------------------------------------------------------------------------------",
      `ORDER TITLE    : ${order.orderTitle}`,
      `COURT / FORUM  : ${order.courtName}`,
      `BENCH          : ${order.bench}`,
      `ORDER DATE     : ${order.orderDate}`,
      `OUTCOME        : ${order.outcome}`,
      "--------------------------------------------------------------------------------",
      "SUMMARY:",
      order.summary,
      "",
      "OPERATIVE ORDER:",
      order.operativeOrder,
      "================================================================================",
    ].join("\n");

    const safeFileName = `${bundle.caseItem.case_ref}_${order.orderDate}_Order_Copy.txt`.replace(
      /[^a-zA-Z0-9._-]/g,
      "_"
    );

    return new NextResponse(textCopy, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to download order copy." },
      { status: 500 }
    );
  }
}
