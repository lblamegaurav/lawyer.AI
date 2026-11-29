import type {
  CaseShowcaseRecord,
  CaseShowcaseStatus,
} from "@/lib/auth/lawyer-session";
import { DEFAULT_SHOWCASE_CASES } from "@/lib/constants/legal-data";
import {
  buildCaseDocumentsSeed,
  buildCaseWorkspaceSeed,
  deterministicUuid,
} from "@/lib/cases/workspace-seeds";
import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalDb } from "@/lib/local-store/db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function buildSeedRows(lawyerProfileId: string): CaseShowcaseRecord[] {
  return DEFAULT_SHOWCASE_CASES.map((item) => ({
    id: deterministicUuid(`case:${lawyerProfileId}:${item.case_ref}`),
    lawyer_profile_id: lawyerProfileId,
    client_user_id: null,
    case_ref: item.case_ref,
    title: item.title,
    client_name: item.client_name,
    client_city: item.client_city,
    practice_area: item.practice_area,
    received_at: item.received_at,
    court_level: item.court_level,
    status: item.status,
    summary: item.summary,
    key_facts: item.key_facts,
    is_showcase: true,
    created_at: item.received_at,
    updated_at: item.received_at,
  }));
}

export async function getLawyerShowcaseCases(
  lawyerProfileId: string
): Promise<CaseShowcaseRecord[]> {
  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      // Assign any unassigned incoming client cases to the verified counsel loading the ledger
      for (const item of db.cases_showcase) {
        if (item.lawyer_profile_id === null && item.client_user_id) {
          item.lawyer_profile_id = lawyerProfileId;
          for (const d of db.case_documents) {
            if (d.case_id === item.id && !d.lawyer_profile_id) {
              d.lawyer_profile_id = lawyerProfileId;
            }
          }
          for (const ws of db.case_workspaces) {
            if (ws.case_id === item.id && !ws.lawyer_profile_id) {
              ws.lawyer_profile_id = lawyerProfileId;
            }
          }
        }
      }

      const existing = db.cases_showcase.filter(
        (c) => c.lawyer_profile_id === lawyerProfileId
      );
      if (existing.length === 0) {
        const seeded = buildSeedRows(lawyerProfileId);
        db.cases_showcase.push(...seeded);
        for (const row of seeded) {
          const docs = buildCaseDocumentsSeed(row, lawyerProfileId);
          db.case_documents.push(...docs);
          db.case_workspaces.push(buildCaseWorkspaceSeed(row, lawyerProfileId, docs));
        }
        return [...seeded].sort((a, b) =>
          b.received_at.localeCompare(a.received_at)
        );
      }
      return [...existing].sort((a, b) =>
        b.received_at.localeCompare(a.received_at)
      );
    });
  }

  const adminClient = createSupabaseAdminClient();

  // Claim any unassigned client-submitted cases atomically
  const { data: claimedCases } = await adminClient
    .from("cases_showcase")
    .update({ lawyer_profile_id: lawyerProfileId })
    .is("lawyer_profile_id", null)
    .not("client_user_id", "is", null)
    .select("id");

  if (claimedCases && claimedCases.length > 0) {
    const claimedIds = claimedCases.map((c) => c.id);
    await Promise.all([
      adminClient
        .from("case_documents")
        .update({ lawyer_profile_id: lawyerProfileId })
        .in("case_id", claimedIds)
        .is("lawyer_profile_id", null),
      adminClient
        .from("case_workspaces")
        .update({ lawyer_profile_id: lawyerProfileId })
        .in("case_id", claimedIds)
        .is("lawyer_profile_id", null),
    ]);
  }

  const { data: existing, error } = await adminClient
    .from("cases_showcase")
    .select("*")
    .eq("lawyer_profile_id", lawyerProfileId)
    .order("received_at", { ascending: false });

  if (error) {
    return buildSeedRows(lawyerProfileId);
  }

  if (!existing || existing.length === 0) {
    const seeded = buildSeedRows(lawyerProfileId).map((row) => ({
      lawyer_profile_id: row.lawyer_profile_id,
      client_user_id: row.client_user_id ?? null,
      case_ref: row.case_ref,
      title: row.title,
      client_name: row.client_name,
      client_city: row.client_city,
      practice_area: row.practice_area,
      received_at: row.received_at,
      court_level: row.court_level,
      status: row.status,
      summary: row.summary,
      key_facts: row.key_facts,
      is_showcase: true,
    }));

    const { data: inserted, error: insertErr } = await adminClient
      .from("cases_showcase")
      .insert(seeded)
      .select("*")
      .order("received_at", { ascending: false });

    if (insertErr || !inserted) {
      return buildSeedRows(lawyerProfileId);
    }

    const insertedCases = inserted as CaseShowcaseRecord[];
    const seededDocs = insertedCases.flatMap((caseRow) =>
      buildCaseDocumentsSeed(caseRow, lawyerProfileId).map((d) => ({
        case_id: d.case_id,
        lawyer_profile_id: d.lawyer_profile_id,
        client_user_id: d.client_user_id,
        title: d.title,
        doc_type: d.doc_type,
        mime_type: d.mime_type,
        file_size_bytes: d.file_size_bytes,
        source_tag: d.source_tag,
        selected_for_ai: d.selected_for_ai,
        content_text: d.content_text,
        storage_bucket: d.storage_bucket,
        storage_path: d.storage_path,
      }))
    );
    if (seededDocs.length > 0) {
      await adminClient.from("case_documents").insert(seededDocs).then(() => undefined, () => undefined);
    }

    return insertedCases;
  }

  return existing as CaseShowcaseRecord[];
}

export async function updateLawyerShowcaseCaseStatus(
  lawyerProfileId: string,
  caseId: string,
  status: CaseShowcaseStatus
): Promise<CaseShowcaseRecord | null> {
  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const target = db.cases_showcase.find(
        (c) => c.id === caseId && c.lawyer_profile_id === lawyerProfileId
      );
      if (!target) return null;
      target.status = status;
      target.updated_at = new Date().toISOString();
      return { ...target };
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("cases_showcase")
    .update({ status })
    .eq("id", caseId)
    .eq("lawyer_profile_id", lawyerProfileId)
    .select("*")
    .maybeSingle();

  if (error || !data) {
    return null;
  }
  return data as CaseShowcaseRecord;
}
