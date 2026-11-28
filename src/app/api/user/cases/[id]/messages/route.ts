import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { sendClientMessageToLawyer } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";
import { userClientMessageSchema } from "@/lib/validation/user";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid case identifier." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = userClientMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid message." },
        { status: 400 }
      );
    }

    const msg = await sendClientMessageToLawyer({
      clientUser: auth.user,
      caseId: id,
      body: parsed.data.body,
    });
    if (!msg) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send message." },
      { status: 500 }
    );
  }
}
