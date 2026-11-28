import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  validateUploadedCaseAttachment,
  type ValidatedCaseAttachment,
} from "@/lib/security/file-validation";
import {
  deleteClientMessageForUser,
  sendClientMessageToLawyer,
} from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";
import {
  deleteClientMessageSchema,
  userClientMessageSchema,
} from "@/lib/validation/user";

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

    const contentType = request.headers.get("content-type") || "";
    let bodyText = "";
    let attachmentTitle: string | null = null;
    let attachment: ValidatedCaseAttachment | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawBody = formData.get("body");
      bodyText = typeof rawBody === "string" ? rawBody : "";
      const fileEntry = formData.get("file");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        attachment = await validateUploadedCaseAttachment(fileEntry);
        if (!bodyText.trim()) {
          bodyText = `Shared file: ${attachment.sanitizedOriginalName}`;
        }
      }
    } else {
      const body = await request.json().catch(() => null);
      const parsed = userClientMessageSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid message." },
          { status: 400 }
        );
      }
      bodyText = parsed.data.body;
      attachmentTitle = parsed.data.attachmentTitle ?? null;
    }

    const parsedBody = userClientMessageSchema.safeParse({
      body: bodyText,
      attachmentTitle,
    });
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid message." },
        { status: 400 }
      );
    }

    const msg = await sendClientMessageToLawyer({
      clientUser: auth.user,
      caseId: id,
      body: parsedBody.data.body,
      attachment,
      attachmentTitle: parsedBody.data.attachmentTitle,
    });
    if (!msg) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json({ message: msg }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to send message." },
      { status: 400 }
    );
  }
}

export async function DELETE(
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
    const parsed = deleteClientMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid delete payload." },
        { status: 400 }
      );
    }

    const messages = await deleteClientMessageForUser({
      clientUserId: auth.user.id,
      caseId: id,
      messageId: parsed.data.messageId,
      mode: parsed.data.mode,
    });

    if (!messages) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json({ messages });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete message." },
      { status: 500 }
    );
  }
}
