import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  requireAdminSessionFromRequest,
  verifySameOriginRequest,
} from "@/lib/security/admin-session";
import { adminSuspendSchema } from "@/lib/validation/admin";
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
    const parsed = adminSuspendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Suspension reason is required." },
        { status: 400 }
      );
    }

    const isReinstate = parsed.data.action === "reinstate";
    const newStatus = isReinstate ? "active" : "suspended";
    const nowIso = new Date().toISOString();

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies();
      const result = await mutateLocalDb((db) => {
        const profile = db.lawyer_profiles.find((p) => p.id === id);
        if (!profile) {
          return { status: 404, error: "Lawyer profile not found.", user: null, bar: "" };
        }
        const user = db.users.find((u) => u.id === profile.user_id) ?? null;
        const previousStatus = profile.verification_status;

        profile.verification_status = newStatus;
        profile.suspension_reason = isReinstate ? null : parsed.data.reason;
        profile.suspended_at = isReinstate ? null : nowIso;
        profile.updated_at = nowIso;

        db.admin_audit_logs.push({
          id: crypto.randomUUID(),
          lawyer_profile_id: id,
          admin_identifier: admin.sub,
          action: isReinstate ? "reinstated" : "suspended",
          previous_status: previousStatus,
          new_status: newStatus,
          reason: parsed.data.reason,
          checklist_verified: null,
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
          { error: result.error ?? "Lawyer profile not found." },
          { status: result.status }
        );
      }

      const notification = await dispatchVerificationDecisionNotification({
        email: result.user.email,
        mobileNumber: result.user.mobile_number,
        fullName: result.user.full_name,
        barEnrollmentNumber: result.bar,
        decision: isReinstate ? "reinstated" : "suspended",
        reason: parsed.data.reason,
      });

      const latestDb = await readLocalDb();
      const response = NextResponse.json({
        status: newStatus,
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
      return NextResponse.json({ error: "Lawyer profile not found." }, { status: 404 });
    }

    const { error: updateErr } = await adminClient
      .from("lawyer_profiles")
      .update({
        verification_status: newStatus,
        suspension_reason: isReinstate ? null : parsed.data.reason,
        suspended_at: isReinstate ? null : nowIso,
      })
      .eq("id", id);

    if (updateErr) {
      return NextResponse.json(
        { error: `Failed to update account status: ${updateErr.message}` },
        { status: 500 }
      );
    }

    await adminClient.from("admin_audit_logs").insert({
      lawyer_profile_id: id,
      admin_identifier: admin.sub,
      action: isReinstate ? "reinstated" : "suspended",
      previous_status: profile.verification_status,
      new_status: newStatus,
      reason: parsed.data.reason,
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
      decision: isReinstate ? "reinstated" : "suspended",
      reason: parsed.data.reason,
    });

    return NextResponse.json({
      status: newStatus,
      notification,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update account status." },
      { status: 500 }
    );
  }
}
