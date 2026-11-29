import { NextRequest, NextResponse } from "next/server";
import { requireAdminSessionFromRequest } from "@/lib/security/admin-session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { readLocalDb } from "@/lib/local-store/db";
import { syncLocalDbFromBrowserCookies } from "@/lib/local-store/browser-sync";

export async function GET(request: NextRequest) {
  const admin = await requireAdminSessionFromRequest(request);
  if (!admin) {
    return NextResponse.json({ error: "Admin authorization required." }, { status: 401 });
  }

  try {
    const statusFilter = request.nextUrl.searchParams.get("status") ?? "pending";
    const query = (request.nextUrl.searchParams.get("q") ?? "").trim().toLowerCase();

    if (!isSupabaseConfigured()) {
      await syncLocalDbFromBrowserCookies();
      const db = await readLocalDb();
      const metrics = {
        pending: db.lawyer_profiles.filter((p) => p.verification_status === "pending")
          .length,
        active: db.lawyer_profiles.filter((p) => p.verification_status === "active").length,
        rejected: db.lawyer_profiles.filter((p) => p.verification_status === "rejected")
          .length,
        suspended: db.lawyer_profiles.filter((p) => p.verification_status === "suspended")
          .length,
      };

      let filtered = db.lawyer_profiles;
      if (
        statusFilter === "pending" ||
        statusFilter === "active" ||
        statusFilter === "rejected" ||
        statusFilter === "suspended"
      ) {
        filtered = filtered.filter((p) => p.verification_status === statusFilter);
      }

      filtered = [...filtered].sort((a, b) =>
        statusFilter === "pending"
          ? a.created_at.localeCompare(b.created_at)
          : b.updated_at.localeCompare(a.updated_at)
      );

      const enriched = filtered
        .map((profile) => {
          const user = db.users.find((u) => u.id === profile.user_id);
          const documents = db.lawyer_documents.filter(
            (d) => d.lawyer_profile_id === profile.id && d.is_current
          );
          const auditLogs = db.admin_audit_logs
            .filter(
              (l) => l.lawyer_profile_id === profile.id && l.action !== "document_viewed"
            )
            .sort((a, b) => b.created_at.localeCompare(a.created_at));

          return {
            ...profile,
            users: user
              ? {
                  id: user.id,
                  full_name: user.full_name,
                  email: user.email,
                  mobile_number: user.mobile_number,
                  email_verified: user.email_verified,
                  mobile_verified: user.mobile_verified,
                  created_at: user.created_at,
                }
              : null,
            documents,
            auditLogs,
          };
        })
        .filter((row) => {
          if (!query) return true;
          return (
            (row.users?.full_name ?? "").toLowerCase().includes(query) ||
            (row.users?.email ?? "").toLowerCase().includes(query) ||
            (row.users?.mobile_number ?? "").toLowerCase().includes(query) ||
            row.bar_enrollment_number.toLowerCase().includes(query) ||
            row.cop_number.toLowerCase().includes(query) ||
            row.state_bar_council.toLowerCase().includes(query)
          );
        });

      return NextResponse.json({
        adminEmail: admin.sub,
        metrics,
        lawyers: enriched,
      });
    }

    const adminClient = createSupabaseAdminClient();

    const [pendingCountRes, activeCountRes, rejectedCountRes, suspendedCountRes] =
      await Promise.all([
        adminClient
          .from("lawyer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "pending"),
        adminClient
          .from("lawyer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "active"),
        adminClient
          .from("lawyer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "rejected"),
        adminClient
          .from("lawyer_profiles")
          .select("id", { count: "exact", head: true })
          .eq("verification_status", "suspended"),
      ]);

    let profileQuery = adminClient.from("lawyer_profiles").select(`
      *,
      users:user_id (
        id,
        full_name,
        email,
        mobile_number,
        email_verified,
        mobile_verified,
        created_at
      )
    `);

    if (
      statusFilter === "pending" ||
      statusFilter === "active" ||
      statusFilter === "rejected" ||
      statusFilter === "suspended"
    ) {
      profileQuery = profileQuery.eq("verification_status", statusFilter);
    }

    if (statusFilter === "pending") {
      profileQuery = profileQuery.order("created_at", { ascending: true });
    } else {
      profileQuery = profileQuery.order("updated_at", { ascending: false });
    }

    const { data: profiles, error } = await profileQuery;
    if (error) {
      return NextResponse.json(
        { error: `Failed to fetch verification queue: ${error.message}` },
        { status: 500 }
      );
    }

    const profileIds = (profiles ?? []).map((p) => p.id);

    const [docsRes, logsRes] =
      profileIds.length > 0
        ? await Promise.all([
            adminClient
              .from("lawyer_documents")
              .select(
                "id, lawyer_profile_id, document_type, original_filename, mime_type, file_size_bytes, sha256_checksum, uploaded_at"
              )
              .in("lawyer_profile_id", profileIds)
              .eq("is_current", true),
            adminClient
              .from("admin_audit_logs")
              .select("id, lawyer_profile_id, action, reason, admin_identifier, created_at")
              .in("lawyer_profile_id", profileIds)
              .neq("action", "document_viewed")
              .order("created_at", { ascending: false }),
          ])
        : [{ data: [] }, { data: [] }];

    const docsByProfile = new Map<string, Array<Record<string, unknown>>>();
    for (const d of docsRes.data ?? []) {
      const list = docsByProfile.get(d.lawyer_profile_id) ?? [];
      list.push(d);
      docsByProfile.set(d.lawyer_profile_id, list);
    }

    const logsByProfile = new Map<string, Array<Record<string, unknown>>>();
    for (const l of logsRes.data ?? []) {
      const list = logsByProfile.get(l.lawyer_profile_id) ?? [];
      list.push(l);
      logsByProfile.set(l.lawyer_profile_id, list);
    }

    const enriched = (profiles ?? [])
      .map((row) => ({
        ...row,
        documents: docsByProfile.get(row.id) ?? [],
        auditLogs: logsByProfile.get(row.id) ?? [],
      }))
      .filter((row) => {
        if (!query) return true;
        const user = row.users as {
          full_name?: string;
          email?: string;
          mobile_number?: string;
        } | null;
        return (
          (user?.full_name ?? "").toLowerCase().includes(query) ||
          (user?.email ?? "").toLowerCase().includes(query) ||
          (user?.mobile_number ?? "").toLowerCase().includes(query) ||
          row.bar_enrollment_number.toLowerCase().includes(query) ||
          row.cop_number.toLowerCase().includes(query) ||
          row.state_bar_council.toLowerCase().includes(query)
        );
      });

    return NextResponse.json({
      adminEmail: admin.sub,
      metrics: {
        pending: pendingCountRes.count ?? 0,
        active: activeCountRes.count ?? 0,
        rejected: rejectedCountRes.count ?? 0,
        suspended: suspendedCountRes.count ?? 0,
      },
      lawyers: enriched,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load admin queue." },
      { status: 500 }
    );
  }
}
