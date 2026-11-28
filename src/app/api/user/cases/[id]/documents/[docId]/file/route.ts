import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { readClientCaseDocumentBinary } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string; docId: string }> }
) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const { id, docId } = await context.params;
    if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(docId).success) {
      return NextResponse.json({ error: "Invalid document request." }, { status: 400 });
    }

    const result = await readClientCaseDocumentBinary(auth.user.id, id, docId);
    if (!result) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const contentType = result.doc.storage_path
      ? result.doc.mime_type
      : "text/plain; charset=utf-8";
    const safeName = result.doc.title.replace(/[^a-zA-Z0-9._-]/g, "_");

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeName}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load document." },
      { status: 500 }
    );
  }
}
