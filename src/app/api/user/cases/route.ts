import { NextRequest, NextResponse } from "next/server";
import {
  validateUploadedCaseAttachment,
  type ValidatedCaseAttachment,
} from "@/lib/security/file-validation";
import { createClientUserCase, getClientUserCases } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";
import { createUserCaseSchema } from "@/lib/validation/user";

export async function GET() {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const cases = await getClientUserCases(auth.user.id);
    return NextResponse.json({ cases });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load your cases." },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const contentType = request.headers.get("content-type") || "";
    let rawPayload: unknown = null;
    const attachments: ValidatedCaseAttachment[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const payloadStr = formData.get("payload");
      if (typeof payloadStr === "string") {
        rawPayload = JSON.parse(payloadStr);
      }

      const files = formData.getAll("files");
      for (const entry of files) {
        if (entry instanceof File && entry.size > 0) {
          attachments.push(await validateUploadedCaseAttachment(entry));
        }
      }
    } else {
      rawPayload = await request.json().catch(() => null);
    }

    const parsed = createUserCaseSchema.safeParse(rawPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid case submission." },
        { status: 400 }
      );
    }

    const createdCase = await createClientUserCase({
      clientUser: auth.user,
      input: parsed.data,
      attachments,
    });

    return NextResponse.json({ caseItem: createdCase }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to submit case." },
      { status: 400 }
    );
  }
}
