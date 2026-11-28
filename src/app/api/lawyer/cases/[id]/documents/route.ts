import { NextRequest, NextResponse } from "next/server";
import { authorizeActiveLawyerForCase } from "@/lib/cases/route-auth";
import {
  createCaseNoteDocument,
  uploadCaseAttachmentDocument,
} from "@/lib/cases/workspace";
import { validateUploadedCaseAttachment } from "@/lib/security/file-validation";
import { createNoteDocumentSchema } from "@/lib/validation/workspace";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const auth = await authorizeActiveLawyerForCase(id);
    if (!auth.ok) return auth.response;

    const contentType = request.headers.get("content-type") || "";
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      const customTitle = formData.get("title");
      const sourceTagRaw = formData.get("sourceTag");
      const sourceTag =
        sourceTagRaw === "Client Upload" ? "Client Upload" : "Lawyer Note";

      if (file instanceof File) {
        const validated = await validateUploadedCaseAttachment(file);
        const doc = await uploadCaseAttachmentDocument({
          userId: auth.lawyerCtx.user.id,
          lawyerProfileId: auth.lawyerCtx.profile.id,
          caseId: auth.caseId,
          sourceTag,
          validated,
          customTitle: typeof customTitle === "string" ? customTitle : undefined,
        });
        if (!doc) {
          return NextResponse.json({ error: "Case record not found." }, { status: 404 });
        }
        return NextResponse.json({ document: doc }, { status: 201 });
      }

      const contentTextRaw = formData.get("contentText");
      const parsed = createNoteDocumentSchema.safeParse({
        title: typeof customTitle === "string" ? customTitle : "",
        contentText: typeof contentTextRaw === "string" ? contentTextRaw : "",
        sourceTag,
      });
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid note payload." },
          { status: 400 }
        );
      }

      const doc = await createCaseNoteDocument({
        lawyerProfileId: auth.lawyerCtx.profile.id,
        caseId: auth.caseId,
        ...parsed.data,
      });
      if (!doc) {
        return NextResponse.json({ error: "Case record not found." }, { status: 404 });
      }
      return NextResponse.json({ document: doc }, { status: 201 });
    }

    const body = await request.json().catch(() => null);
    const parsed = createNoteDocumentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid note payload." },
        { status: 400 }
      );
    }

    const doc = await createCaseNoteDocument({
      lawyerProfileId: auth.lawyerCtx.profile.id,
      caseId: auth.caseId,
      ...parsed.data,
    });
    if (!doc) {
      return NextResponse.json({ error: "Case record not found." }, { status: 404 });
    }

    return NextResponse.json({ document: doc }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to attach case source." },
      { status: 400 }
    );
  }
}
