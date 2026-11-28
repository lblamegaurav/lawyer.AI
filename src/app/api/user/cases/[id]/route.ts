import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getClientCaseById } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid case identifier." }, { status: 400 });
    }

    const caseItem = await getClientCaseById(auth.user.id, id);
    if (!caseItem) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json({ caseItem });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load case room." },
      { status: 500 }
    );
  }
}
