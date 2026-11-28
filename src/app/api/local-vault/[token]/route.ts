import { NextRequest, NextResponse } from "next/server";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";
import {
  readVaultFile,
  verifyLocalSignedVaultToken,
} from "@/lib/local-store/db";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  const admin = await requireAdminSessionFromRequest(request);
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  const { token } = await context.params;
  const payload = verifyLocalSignedVaultToken(token);
  if (!payload) {
    return NextResponse.json(
      { error: "Signed document URL has expired or is invalid." },
      { status: 403 }
    );
  }

  try {
    const fileBuffer = await readVaultFile(payload.storagePath);
    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": payload.mimeType,
        "Content-Disposition": `inline; filename="${payload.filename.replace(/"/g, "")}"`,
        "Cache-Control": "no-store, max-age=0",
        "X-Robots-Tag": "noindex, nofollow, noarchive",
        "X-Frame-Options": "SAMEORIGIN",
      },
    });
  } catch {
    return NextResponse.json({ error: "Document object not found." }, { status: 404 });
  }
}
