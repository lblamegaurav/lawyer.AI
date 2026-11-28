import { NextResponse } from "next/server";
import { listVerifiedLawyersForUser } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";

export async function GET() {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const lawyers = await listVerifiedLawyersForUser();
    return NextResponse.json({ lawyers });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load advocates." },
      { status: 500 }
    );
  }
}
