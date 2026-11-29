import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  requireAdminSessionFromRequest,
  verifySameOriginRequest,
} from "@/lib/security/admin-session";
import { adminApproveSchema } from "@/lib/validation/admin";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { extractClientIp } from "@/lib/security/admin-rate-limit";
import { dispatchVerificationDecisionNotification } from "@/lib/notifications/dispatcher";
import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";
import {
  refreshLawyerSyncCookies,
  syncLocalDbFromBrowserCookies,
} from "@/lib/local-store/browser-sync";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOriginRequest(request)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const admin = await requireAdminSessionFromRequest(request);
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Invalid lawyer profile ID." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = adminApproveSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ??
            "All three verification checklist confirmations are mandatory before approval.",
        },
        { status: 400 }
      );
    }

    const nowIso = new Date().toISOString();

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies();
      const result = await mutateLocalDb((db) => {
        const profile = db.lawyer_profiles.find((p) => p.id === id);
        if (!profile) {
          return { status: 404, error: "Lawyer application not found.", user: null, bar: "" };
        }
        if (profile.verification_status === "active") {
          return {
            status: 409,
            error: "Application is already verified and active.",
            user: null,
            bar: "",
          };
        }
        const user = db.users.find((u) => u.id === profile.user_id) ?? null;
        const previousStatus = profile.verification_status;

        profile.verification_status = "active";
        profile.verified_at = nowIso;
        profile.verified_by = admin.sub;
        profile.rejection_reason = null;
        profile.suspension_reason = null;
        profile.rejected_at = null;
        profile.suspended_at = null;
        profile.updated_at = nowIso;

        db.admin_audit_logs.push({
          id: crypto.randomUUID(),
          lawyer_profile_id: id,
          admin_identifier: admin.sub,
          action: "approved",
          previous_status: previousStatus,
          new_status: "active",
          reason: null,
          checklist_verified: parsed.data.checklist,
          ip_address: extractClientIp(request),
          user_agent: request.headers.get("user-agent") ?? "unknown",
          created_at: nowIso,
        });

        return {
          status: 200,
          error: null,
          user,
          bar: profile.bar_enrollment_number,
        };
      });

      if (result.error || !result.user) {
        return NextResponse.json(
          { error: result.error ?? "Lawyer application not found." },
          { status: result.status }
        );
      }

      const notification = await dispatchVerificationDecisionNotification({
        email: result.user.email,
        mobileNumber: result.user.mobile_number,
        fullName: result.user.full_name,
        barEnrollmentNumber: result.bar,
        decision: "approved",
      });

      const latestDb = await readLocalDb();
      const response = NextResponse.json({
        status: "active",
        verifiedAt: nowIso,
        notification,
      });
      await refreshLawyerSyncCookies(response, request, latestDb, result.user.id, {
        onlyUpdateCtxIfMatches: true,
      });
      return response;
    }

    const adminClient = createSupabaseAdminClient();
    const { data: profile, error: fetchErr } = await adminClient
      .from("lawyer_profiles")
      .select(
        `
        id,
        user_id,
        bar_enrollment_number,
        verification_status,
        users:user_id (
          full_name,
          email,
          mobile_number
        )
      `
      )
      .eq("id", id)
      .single();

    if (fetchErr || !profile) {
      return NextResponse.json({ error: "Lawyer application not found." }, { status: 404 });
    }

    if (profile.verification_status === "active") {
      return NextResponse.json(
        { error: "Application is already verified and active." },
        { status: 409 }
      );
    }

    const { error: updateErr } = await adminClient
      .from("lawyer_profiles")
      .update({
        verification_status: "active",
        verified_at: nowIso,
        verified_by: admin.sub,
        rejection_reason: null,
        suspension_reason: null,
        rejected_at: null,
        suspended_at: null,
      })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: `Failed to approve application: ${updateErr.message}` },
        { status: 500 }
      );
    }

    await adminClient.from("admin_audit_logs").insert({
      lawyer_profile_id: id,
      admin_identifier: admin.sub,
      action: "approved",
      previous_status: profile.verification_status,
      new_status: "active",
      checklist_verified: parsed.data.checklist,
      ip_address: extractClientIp(request),
      user_agent: request.headers.get("user-agent") ?? "unknown",
    });

    const userInfo = profile.users as unknown as {
      full_name: string;
      email: string;
      mobile_number: string;
    };

    const notification = await dispatchVerificationDecisionNotification({
      email: userInfo.email,
      mobileNumber: userInfo.mobile_number,
      fullName: userInfo.full_name,
      barEnrollmentNumber: profile.bar_enrollment_number,
      decision: "approved",
    });

    return NextResponse.json({
      status: "active",
      verifiedAt: nowIso,
      notification,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Approval failed." },
      { status: 500 }
    );
  }
}
