import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { respondToClientAppointment } from "@/lib/user/portal";
import { authorizeClientUser } from "@/lib/user/route-auth";
import { userAppointmentResponseSchema } from "@/lib/validation/user";

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string; apptId: string }> }
) {
  try {
    const auth = await authorizeClientUser();
    if (!auth.ok) return auth.response;

    const { id, apptId } = await context.params;
    if (!z.string().uuid().safeParse(id).success || !z.string().uuid().safeParse(apptId).success) {
      return NextResponse.json({ error: "Invalid appointment request." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = userAppointmentResponseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid appointment status." },
        { status: 400 }
      );
    }

    const appointments = await respondToClientAppointment({
      clientUserId: auth.user.id,
      caseId: id,
      appointmentId: apptId,
      status: parsed.data.status,
      note: parsed.data.note,
    });

    if (!appointments) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    return NextResponse.json({ appointments });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update appointment." },
      { status: 500 }
    );
  }
}
