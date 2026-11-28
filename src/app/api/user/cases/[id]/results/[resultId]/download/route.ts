import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientCaseById } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; resultId: string }> }
) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const { id, resultId } = await context.params;
    if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(resultId).success) {
      return NextResponse.json({ error: "Invalid court order download request." }, { status: 400 });
    }

    const caseItem = await getClientCaseById(auth.user.id, id);
    if (!caseItem) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    const order = caseItem.results.find((r) => r.id === resultId);
    if (!order) {
      return NextResponse.json({ error: "Court order not found." }, { status: 404 });
    }

    const text = [
      "CERTIFIED CASE RECORD / COURT ORDER SUMMARY",
      `Case Reference: ${caseItem.caseRef}`,
      `Matter: ${caseItem.title}`,
      `Court: ${order.courtName}`,
      `Bench: ${order.bench}`,
      `Order Date: ${order.orderDate}`,
      `Outcome: ${order.outcome}`,
      "",
      `Title: ${order.orderTitle}`,
      "",
      "SUMMARY:",
      order.summary,
      "",
      "OPERATIVE ORDER:",
      order.operativeOrder,
    ].join("\n");

    const safeFile = order.orderTitle.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);

    return new NextResponse(text, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeFile}.txt"`,
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to download court order." },
      { status: 500 }
    );
  }
}
