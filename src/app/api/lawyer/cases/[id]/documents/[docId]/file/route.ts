import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import { readOwnedCaseDocumentBinary } from "@/lib/cases/workspace";

export async function GET(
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

    const result = await readOwnedCaseDocumentBinary(
      auth.lawyerCtx.profile.id,
      auth.caseId,
      docId
    );
    if (!result) {
      return NextResponse.json({ error: "Case document not found." }, { status: 404 });
    }

    const contentType = result.doc.storage_path
      ? result.doc.mime_type
      : "text/plain; charset=utf-8";
    const safeFilename = result.doc.title.replace(/[^a-zA-Z0-9._-]/g, "_");

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${safeFilename}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store, max-age=0",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load case document." },
      { status: 500 }
    );
  }
}
