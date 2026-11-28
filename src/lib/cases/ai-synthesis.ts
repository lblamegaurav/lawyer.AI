import crypto from "node:crypto";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import { generateGeminiText, isGeminiConfigured } from "@/lib/ai/gemini";
import type { CaseDocumentRecord, CaseWorkspaceState } from "@/lib/cases/types";
import { isSupabaseConfigured } from "@/lib/env";
import { mutateLocalDb, readLocalDb } from "@/lib/local-store/db";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

function buildPublicCaseRecordText(params: {
  caseItem: CaseShowcaseRecord;
  documents: CaseDocumentRecord[];
  workspace: CaseWorkspaceState | null;
}): string {
  const { caseItem, documents, workspace } = params;
  const qaText = (caseItem.intake_answers ?? [])
    .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
    .join("\n\n");

  const docsText = documents
    .map(
      (d) =>
        `=== DOCUMENT: ${d.title} (${d.source_tag}) ===\n${d.content_text}`
    )
    .join("\n\n");

  const publicRecords = (workspace?.records ?? [])
    .filter((r) => !r.isPrivate)
    .map(
      (r) => `- [${r.category}] ${r.title} (${r.referenceNo}, ${r.filingDate}): ${r.notes}`
    )
    .join("\n");

  const hearings = (workspace?.hearings ?? [])
    .map(
      (h) =>
        `- ${h.date} ${h.time} | ${h.courtRoom} | Bench: ${h.bench} | Stage: ${h.stage} (${h.status})`
    )
    .join("\n");

  const results = (workspace?.results ?? [])
    .map(
      (r) =>
        `- ${r.orderDate} | ${r.orderTitle} (${r.outcome}) | ${r.courtName}\n  Summary: ${r.summary}\n  Operative Order: ${r.operativeOrder}`
    )
    .join("\n");

  return [
    `CASE REF: ${caseItem.case_ref}`,
    `TITLE: ${caseItem.title}`,
    `PRACTICE AREA: ${caseItem.practice_area}`,
    `COURT LEVEL: ${caseItem.court_level}`,
    `CLIENT: ${caseItem.client_name} (${caseItem.client_city})`,
    "",
    "DESCRIPTION:",
    caseItem.summary,
    "",
    "KEY FACTS:",
    caseItem.key_facts.join("\n") || "Not provided.",
    "",
    "INTAKE Q&A:",
    qaText || "Not provided.",
    "",
    "UPLOADED DOCUMENTS (FULL TEXT):",
    docsText || "No documents attached yet.",
    ...(publicRecords ? ["", "PUBLIC CASE RECORDS:", publicRecords] : []),
    ...(hearings ? ["", "HEARINGS:", hearings] : []),
    ...(results ? ["", "COURT RESULTS & ORDERS:", results] : []),
  ].join("\n");
}

function buildDeterministicSynthesis(
  caseItem: CaseShowcaseRecord,
  documents: CaseDocumentRecord[]
): string {
  const docList =
    documents.length > 0
      ? documents.map((d) => `• ${d.title} (${d.source_tag}) [Source: ${d.title}]`).join("\n")
      : "• No supporting documents attached yet.";

  return [
    `EXECUTIVE CASE SYNTHESIS · ${caseItem.case_ref}`,
    "",
    "1. Key Facts",
    `• ${caseItem.summary}`,
    ...(caseItem.key_facts.length > 0
      ? caseItem.key_facts.map((f) => `• ${f}`)
      : ["• Additional factual details await client document verification."]),
    "",
    "2. Parties Involved",
    `• Client / Petitioner / Complainant: ${caseItem.client_name} (${caseItem.client_city})`,
    "• Opposite Party: As referenced in uploaded notices/pleadings (verify exact legal entity names before filing).",
    "",
    "3. Legal Issues",
    `• Primary Practice Area: ${caseItem.practice_area} (${caseItem.court_level})`,
    "• Threshold verification: Limitation window, territorial jurisdiction, and statutory pre-suit notice compliance.",
    "",
    "4. Timeline",
    `• ${caseItem.received_at.slice(0, 10)}: Case intake created and routed under ${caseItem.case_ref}.`,
    "",
    "5. Missing Documents & Uploaded Evidence",
    docList,
    "• Checklist: Verify signed originals, payment/bank proofs, and executed Vakalatnama prior to first listing.",
  ].join("\n");
}

export async function triggerCaseAutoSynthesis(caseId: string): Promise<{
  synthesis: string;
  updatedAt: string;
} | null> {
  let caseItem: CaseShowcaseRecord | null = null;
  let documents: CaseDocumentRecord[] = [];
  let workspace: CaseWorkspaceState | null = null;

  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    caseItem = db.cases_showcase.find((c) => c.id === caseId) ?? null;
    if (!caseItem) return null;
    documents = db.case_documents.filter((d) => d.case_id === caseId);
    workspace = db.case_workspaces.find((w) => w.case_id === caseId) ?? null;
  } else {
    const adminClient = createSupabaseAdminClient();
    const [cRes, dRes, wRes] = await Promise.all([
      adminClient.from("cases_showcase").select("*").eq("id", caseId).maybeSingle(),
      adminClient
        .from("case_documents")
        .select("*")
        .eq("case_id", caseId)
        .order("created_at", { ascending: true }),
      adminClient.from("case_workspaces").select("*").eq("case_id", caseId).maybeSingle(),
    ]);
    caseItem = (cRes.data as CaseShowcaseRecord | null) ?? null;
    if (!caseItem) return null;
    documents = (dRes.data ?? []) as CaseDocumentRecord[];
    workspace = (wRes.data as CaseWorkspaceState | null) ?? null;
  }

  let synthesis = buildDeterministicSynthesis(caseItem, documents);

  if (isGeminiConfigured() && process.env.VITEST !== "true") {
    try {
      const contextText = buildPublicCaseRecordText({
        caseItem,
        documents,
        workspace,
      });

      const prompt = `You are LexVerify AI Senior Case Synthesis Engine assisting an Indian advocate.
Analyze the entire case record below cleanly and thoroughly WITHOUT arbitrary length cuts or omission. Do NOT fabricate facts, dates, or citations; mark absent details as "Not provided". Cite source filenames using [Source: ExactFilename].

Produce a clean structured Case Synthesis with these 5 sections:
1. Key Facts
2. Parties Involved
3. Legal Issues
4. Timeline
5. Missing Documents & Immediate Counsel Checks

=== COMPLETE CASE RECORD ===
${contextText}`;

      synthesis = await generateGeminiText(prompt, 60000);
    } catch {
      // Preserve clean fallback if network/quota temporarily unavailable
    }
  }

  const nowIso = new Date().toISOString();
  const citations = documents.map((d) => d.title);

  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const ws = db.case_workspaces.find((w) => w.case_id === caseId);
      if (ws) {
        ws.ai_analysis = synthesis;
        ws.ai_analysis_updated_at = nowIso;
        if (!ws.ai_overview) {
          ws.ai_overview = synthesis;
          ws.ai_overview_updated_at = nowIso;
        }
        const firstAssistant = ws.ai_messages.find((m) => m.role === "assistant");
        if (firstAssistant && ws.ai_messages.length <= 1) {
          firstAssistant.content = synthesis;
          firstAssistant.citations = citations;
          firstAssistant.createdAt = nowIso;
        } else {
          ws.ai_messages.push({
            id: crypto.randomUUID(),
            role: "assistant",
            content: `Updated Auto-Synthesis (${documents.length} source document(s)):\n\n${synthesis}`,
            citations,
            createdAt: nowIso,
          });
        }
        ws.updated_at = nowIso;
      }
    });
  } else {
    const adminClient = createSupabaseAdminClient();
    const existingMessages = workspace?.ai_messages ?? [];
    let nextAiMessages = existingMessages;
    if (existingMessages.length <= 1 && existingMessages[0]?.role === "assistant") {
      nextAiMessages = [
        {
          ...existingMessages[0],
          content: synthesis,
          citations,
          createdAt: nowIso,
        },
      ];
    } else {
      nextAiMessages = [
        ...existingMessages,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: `Updated Auto-Synthesis (${documents.length} source document(s)):\n\n${synthesis}`,
          citations,
          createdAt: nowIso,
        },
      ];
    }

    await adminClient
      .from("case_workspaces")
      .update({
        ai_analysis: synthesis,
        ai_analysis_updated_at: nowIso,
        ...(workspace?.ai_overview ? {} : { ai_overview: synthesis, ai_overview_updated_at: nowIso }),
        ai_messages: nextAiMessages,
      })
      .eq("case_id", caseId);
  }

  return { synthesis, updatedAt: nowIso };
}
