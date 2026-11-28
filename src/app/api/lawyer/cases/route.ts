import { NextResponse } from "next/server";
import { getAuthenticatedLawyerContext } from "@/lib/auth/lawyer-session";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";

export async function GET() {
  try {
    const context = await getAuthenticatedLawyerContext();
    if (!context) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (context.profile.verification_status !== "active") {
      return NextResponse.json(
        { error: "Case ledger is restricted to verified advocates." },
        { status: 403 }
      );
    }

    const cases = await getLawyerShowcaseCases(context.profile.id);
    return NextResponse.json({ cases });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load case ledger." },
      { status: 500 }
    );
  }
}
