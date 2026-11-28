import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { validateUploadedCaseAttachment } from "@/lib/security/file-validation";
import { addClientCaseDocument } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";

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

    const formData = await request.formData();
    const fileEntry = formData.get("file");
    const customTitle = formData.get("title");
    if (!(fileEntry instanceof File)) {
      return NextResponse.json(
        { error: "Please select a document to upload." },
        { status: 400 }
      );
    }

    const validated = await validateUploadedCaseAttachment(fileEntry);
    const result = await addClientCaseDocument({
      clientUser: auth.user,
      caseId: id,
      validated,
      customTitle: typeof customTitle === "string" ? customTitle : undefined,
    });

    if (!result) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to upload document." },
      { status: 400 }
    );
  }
}
