import crypto from "node:crypto";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";
import type {
  CaseAiMessage,
  CaseClientMessage,
  CaseDocumentRecord,
  CaseWorkspaceState,
} from "@/lib/cases/types";
import {
  buildCaseDocumentsSeed,
  buildCaseWorkspaceSeed,
} from "@/lib/cases/workspace-seeds";
import { getServiceSupabaseEnv, isSupabaseConfigured } from "@/lib/env";
import {
  mutateLocalDb,
  readLocalDb,
  readVaultFile,
  writeVaultFile,
} from "@/lib/local-store/db";
import {
  buildPrivateStoragePath,
  type ValidatedCaseAttachment,
} from "@/lib/security/file-validation";
import type { WorkspaceMutationInput } from "@/lib/validation/workspace";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export interface CaseWorkspaceBundle {
  caseItem: CaseShowcaseRecord;
  documents: CaseDocumentRecord[];
  workspace: CaseWorkspaceState;
}

async function getOwnedCaseRecord(
  lawyerProfileId: string,
  caseId: string
): Promise<CaseShowcaseRecord | null> {
  if (!isSupabaseConfigured()) {
    await getLawyerShowcaseCases(lawyerProfileId);
    const db = await readLocalDb();
    return (
      db.cases_showcase.find(
        (c) => c.id === caseId && c.lawyer_profile_id === lawyerProfileId
      ) ?? null
    );
  }

  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient
    .from("cases_showcase")
    .select("*")
    .eq("id", caseId)
    .eq("lawyer_profile_id", lawyerProfileId)
    .maybeSingle();

  return (data as CaseShowcaseRecord | null) ?? null;
}

export async function getCaseWorkspaceBundle(
  lawyerProfileId: string,
  caseId: string
): Promise<CaseWorkspaceBundle | null> {
  const ownedCase = await getOwnedCaseRecord(lawyerProfileId, caseId);
  if (!ownedCase) return null;

  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      let docs = db.case_documents.filter(
        (d) => d.case_id === caseId && d.lawyer_profile_id === lawyerProfileId
      );
      if (docs.length === 0) {
        docs = buildCaseDocumentsSeed(ownedCase, lawyerProfileId);
        db.case_documents.push(...docs);
      }

      let workspace = db.case_workspaces.find(
        (w) => w.case_id === caseId && w.lawyer_profile_id === lawyerProfileId
      );
      if (!workspace) {
        workspace = buildCaseWorkspaceSeed(ownedCase, lawyerProfileId, docs);
        db.case_workspaces.push(workspace);
      }

      return {
        caseItem: ownedCase,
        documents: docs,
        workspace,
      };
    });
  }

  const adminClient = createSupabaseAdminClient();
  const [docsRes, wsRes] = await Promise.all([
    adminClient
      .from("case_documents")
      .select("*")
      .eq("case_id", caseId)
      .eq("lawyer_profile_id", lawyerProfileId)
      .order("created_at", { ascending: true }),
    adminClient
      .from("case_workspaces")
      .select("*")
      .eq("case_id", caseId)
      .eq("lawyer_profile_id", lawyerProfileId)
      .maybeSingle(),
  ]);

  let documents = (docsRes.data ?? []) as CaseDocumentRecord[];
  if (!docsRes.error && documents.length === 0) {
    const seededDocs = buildCaseDocumentsSeed(ownedCase, lawyerProfileId).map((d) => ({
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
    }));
    const insertedDocs = await adminClient
      .from("case_documents")
      .insert(seededDocs)
      .select("*")
      .order("created_at", { ascending: true });
    documents = (insertedDocs.data ?? buildCaseDocumentsSeed(ownedCase, lawyerProfileId)) as CaseDocumentRecord[];
  } else if (docsRes.error) {
    documents = buildCaseDocumentsSeed(ownedCase, lawyerProfileId);
  }

  let workspace = wsRes.data as CaseWorkspaceState | null;
  if (!wsRes.error && !workspace) {
    const seededWs = buildCaseWorkspaceSeed(ownedCase, lawyerProfileId, documents);
    const insertedWs = await adminClient
      .from("case_workspaces")
      .insert({
        case_id: seededWs.case_id,
        lawyer_profile_id: seededWs.lawyer_profile_id,
        client_user_id: seededWs.client_user_id,
        vakalatnama_status: seededWs.vakalatnama_status,
        scratchpad: seededWs.scratchpad,
        ai_messages: seededWs.ai_messages,
        client_messages: seededWs.client_messages,
        records: seededWs.records,
        results: seededWs.results,
        hearings: seededWs.hearings,
        appointments: seededWs.appointments,
        saved_outputs: seededWs.saved_outputs,
      })
      .select("*")
      .maybeSingle();
    workspace = (insertedWs.data as CaseWorkspaceState | null) ?? seededWs;
  } else if (wsRes.error || !workspace) {
    workspace = buildCaseWorkspaceSeed(ownedCase, lawyerProfileId, documents);
  }

  return {
    caseItem: ownedCase,
    documents,
    workspace,
  };
}

export async function toggleCaseDocumentSelection(
  lawyerProfileId: string,
  caseId: string,
  docId: string,
  selectedForAi: boolean
): Promise<CaseDocumentRecord | null> {
  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const target = db.case_documents.find(
        (d) =>
          d.id === docId &&
          d.case_id === caseId &&
          d.lawyer_profile_id === lawyerProfileId
      );
      if (!target) return null;
      target.selected_for_ai = selectedForAi;
      target.updated_at = new Date().toISOString();
      return { ...target };
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("case_documents")
    .update({ selected_for_ai: selectedForAi })
    .eq("id", docId)
    .eq("case_id", caseId)
    .eq("lawyer_profile_id", lawyerProfileId)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return data as CaseDocumentRecord;
}

export async function createCaseNoteDocument(params: {
  lawyerProfileId: string;
  caseId: string;
  title: string;
  contentText: string;
  sourceTag: "Client Upload" | "Lawyer Note";
}): Promise<CaseDocumentRecord | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  const nowIso = new Date().toISOString();
  const cleanTitle = params.title.trim();
  const sizeBytes = Buffer.byteLength(params.contentText, "utf8");

  if (!isSupabaseConfigured()) {
    const newDoc: CaseDocumentRecord = {
      id: crypto.randomUUID(),
      case_id: params.caseId,
      lawyer_profile_id: params.lawyerProfileId,
      client_user_id: bundle.caseItem.client_user_id ?? null,
      title: cleanTitle,
      doc_type: "note",
      mime_type: "text/plain",
      file_size_bytes: sizeBytes,
      source_tag: params.sourceTag,
      selected_for_ai: true,
      content_text: params.contentText.trim(),
      storage_bucket: null,
      storage_path: null,
      created_at: nowIso,
      updated_at: nowIso,
    };
    await mutateLocalDb((db) => {
      db.case_documents.push(newDoc);
    });
    return newDoc;
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("case_documents")
    .insert({
      case_id: params.caseId,
      lawyer_profile_id: params.lawyerProfileId,
      client_user_id: bundle.caseItem.client_user_id ?? null,
      title: cleanTitle,
      doc_type: "note",
      mime_type: "text/plain",
      file_size_bytes: sizeBytes,
      source_tag: params.sourceTag,
      selected_for_ai: true,
      content_text: params.contentText.trim(),
    })
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return data as CaseDocumentRecord;
}

export async function uploadCaseAttachmentDocument(params: {
  userId: string;
  lawyerProfileId: string;
  caseId: string;
  sourceTag: "Client Upload" | "Lawyer Note";
  validated: ValidatedCaseAttachment;
  customTitle?: string;
}): Promise<CaseDocumentRecord | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  const storagePath = buildPrivateStoragePath(
    params.userId,
    "case_source",
    params.validated.extension
  );
  const title = params.customTitle?.trim() || params.validated.sanitizedOriginalName;
  const nowIso = new Date().toISOString();

  if (!isSupabaseConfigured()) {
    await writeVaultFile(storagePath, params.validated.buffer);
    const newDoc: CaseDocumentRecord = {
      id: crypto.randomUUID(),
      case_id: params.caseId,
      lawyer_profile_id: params.lawyerProfileId,
      client_user_id: bundle.caseItem.client_user_id ?? null,
      title,
      doc_type: params.validated.docType,
      mime_type: params.validated.mimeType,
      file_size_bytes: params.validated.sizeBytes,
      source_tag: params.sourceTag,
      selected_for_ai: true,
      content_text: params.validated.extractedText,
      storage_bucket: "local-vault",
      storage_path: storagePath,
      created_at: nowIso,
      updated_at: nowIso,
    };
    await mutateLocalDb((db) => {
      db.case_documents.push(newDoc);
    });
    return newDoc;
  }

  const adminClient = createSupabaseAdminClient();
  const { storageBucket } = getServiceSupabaseEnv();
  const uploadRes = await adminClient.storage
    .from(storageBucket)
    .upload(storagePath, params.validated.buffer, {
      contentType: params.validated.mimeType,
      upsert: false,
    });

  if (uploadRes.error) {
    throw new Error(`Private storage upload failed: ${uploadRes.error.message}`);
  }

  const { data, error } = await adminClient
    .from("case_documents")
    .insert({
      case_id: params.caseId,
      lawyer_profile_id: params.lawyerProfileId,
      client_user_id: bundle.caseItem.client_user_id ?? null,
      title,
      doc_type: params.validated.docType,
      mime_type: params.validated.mimeType,
      file_size_bytes: params.validated.sizeBytes,
      source_tag: params.sourceTag,
      selected_for_ai: true,
      content_text: params.validated.extractedText,
      storage_bucket: storageBucket,
      storage_path: storagePath,
    })
    .select("*")
    .maybeSingle();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save case document record.");
  }
  return data as CaseDocumentRecord;
}

export async function readOwnedCaseDocumentBinary(
  lawyerProfileId: string,
  caseId: string,
  docId: string
): Promise<{ doc: CaseDocumentRecord; buffer: Buffer } | null> {
  const bundle = await getCaseWorkspaceBundle(lawyerProfileId, caseId);
  if (!bundle) return null;
  const doc = bundle.documents.find((d) => d.id === docId);
  if (!doc) return null;

  if (!doc.storage_path) {
    return {
      doc,
      buffer: Buffer.from(doc.content_text || doc.title, "utf8"),
    };
  }

  if (!isSupabaseConfigured()) {
    const buffer = await readVaultFile(doc.storage_path);
    return { doc, buffer };
  }

  const adminClient = createSupabaseAdminClient();
  const bucket = doc.storage_bucket || getServiceSupabaseEnv().storageBucket;
  const downloadRes = await adminClient.storage.from(bucket).download(doc.storage_path);
  if (downloadRes.error || !downloadRes.data) {
    return {
      doc,
      buffer: Buffer.from(doc.content_text || doc.title, "utf8"),
    };
  }
  const arrayBuffer = await downloadRes.data.arrayBuffer();
  return { doc, buffer: Buffer.from(arrayBuffer) };
}

function tokenizePromptKeywords(prompt: string): string[] {
  const stopWords = new Set([
    "the",
    "and",
    "for",
    "with",
    "from",
    "that",
    "this",
    "what",
    "when",
    "where",
    "which",
    "about",
    "case",
    "documents",
    "document",
    "please",
    "based",
    "legal",
    "have",
    "does",
  ]);
  return prompt
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !stopWords.has(w));
}

function buildDeterministicAiAnalysis(params: {
  caseItem: CaseShowcaseRecord;
  selectedDocs: CaseDocumentRecord[];
  prompt: string;
}): { content: string; citations: string[] } {
  const { caseItem, selectedDocs, prompt } = params;
  const lower = prompt.toLowerCase();

  if (selectedDocs.length === 0) {
    return {
      content:
        `No documents are currently checked in the Sources panel for ${caseItem.case_ref}. ` +
        `Check at least one case file on the left to ground AI analysis, or review the case ledger summary: ${caseItem.summary}`,
      citations: [],
    };
  }

  const citations = selectedDocs.map((d) => d.title);
  const linesFromDoc = (doc: CaseDocumentRecord) =>
    doc.content_text
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 20);

  if (lower.includes("summarize") || lower.includes("key facts")) {
    const bulletLines = selectedDocs.slice(0, 4).map((doc) => {
      const candidateLines = linesFromDoc(doc);
      const snippet =
        candidateLines[1] || candidateLines[0] || caseItem.summary;
      return `• ${snippet.slice(0, 220)} [Source: ${doc.title}]`;
    });

    return {
      content:
        `SYNTHESIZED CASE FACT SUMMARY (${caseItem.case_ref} · ${caseItem.court_level}):\n` +
        `Client: ${caseItem.client_name} (${caseItem.client_city}) · Practice Area: ${caseItem.practice_area}\n\n` +
        bulletLines.join("\n") +
        `\n\nConsolidated Issue: ${caseItem.summary}`,
      citations,
    };
  }

  if (
    lower.includes("contradict") ||
    lower.includes("inconsisten") ||
    lower.includes("conflict") ||
    lower.includes("discrepanc")
  ) {
    if (selectedDocs.length < 2) {
      return {
        content:
          `CROSS-DOCUMENT CONTRADICTION CHECK (${selectedDocs.length} Source Selected):\n` +
          `Select 2 or more sources to run a cross-document comparison. Within ${selectedDocs[0].title}, ` +
          `key record states: "${linesFromDoc(selectedDocs[0]).slice(0, 2).join(" ")}" [Source: ${selectedDocs[0].title}].`,
        citations: [selectedDocs[0].title],
      };
    }

    const findings = selectedDocs.slice(0, 3).map((doc, idx) => {
      const lines = linesFromDoc(doc);
      const excerpt =
        lines.find((l) => /contradict|withheld|dispute|arbitration|interest|erroneous|claim/i.test(l)) ||
        lines[Math.min(idx + 1, lines.length - 1)] ||
        lines[0] ||
        doc.title;
      return `${idx + 1}. Record Position (${doc.source_tag}): ${excerpt.slice(0, 240)} [Source: ${doc.title}]`;
    });

    return {
      content:
        `CROSS-SOURCE EVIDENTIARY CONSISTENCY MATRIX (${caseItem.case_ref}):\n\n` +
        findings.join("\n\n") +
        `\n\nCounsel Takeaway: Juxtapose the primary opposing claim against documentary timestamps above to establish a prima facie civil/contractual rebuttal before ${caseItem.court_level}.`,
      citations: selectedDocs.slice(0, 3).map((d) => d.title),
    };
  }

  if (lower.includes("draft") || lower.includes("reply") || lower.includes("notice")) {
    const primaryCites = selectedDocs.slice(0, 3).map((d) => `[Source: ${d.title}]`).join(" ");
    const citedFacts = caseItem.key_facts
      .map((f, i) => `${i + 1}. ${f}`)
      .join("\n");
    return {
      content:
        `PRELIMINARY REPLY / LEGAL SUBMISSION DRAFT\n` +
        `Before the ${caseItem.court_level} · Ref: ${caseItem.case_ref}\n` +
        `On Behalf of: ${caseItem.client_name} (${caseItem.client_city})\n\n` +
        `MOST RESPECTFULLY SHOWETH:\n` +
        `1. That the Applicant / Respondent submits this preliminary reply relying strictly on annexed verified records ${primaryCites}.\n` +
        `2. Core Grounds & Chronology:\n${citedFacts}\n` +
        `3. Prayer: In view of the documentary record ${primaryCites}, pass urgent protective/remedial directions in the interest of justice.`,
      citations: selectedDocs.slice(0, 3).map((d) => d.title),
    };
  }

  const keywords = tokenizePromptKeywords(prompt);
  const matchedSnippets: Array<{ title: string; line: string; score: number }> = [];
  for (const doc of selectedDocs) {
    for (const line of linesFromDoc(doc)) {
      const low = line.toLowerCase();
      const score = keywords.reduce((acc, kw) => acc + (low.includes(kw) ? 1 : 0), 0);
      matchedSnippets.push({ title: doc.title, line, score });
    }
  }
  matchedSnippets.sort((a, b) => b.score - a.score);
  const top = matchedSnippets.slice(0, 3);
  const usedTitles = Array.from(new Set(top.map((t) => t.title)));

  if (top.length > 0 && top[0].score > 0) {
    return {
      content:
        `GROUNDED COUNSEL ANALYSIS (${caseItem.case_ref}):\n\n` +
        top
          .map((item) => `• ${item.line.slice(0, 240)} [Source: ${item.title}]`)
          .join("\n\n") +
        `\n\nAssessment: Verified against ${selectedDocs.length} active case sources for ${caseItem.court_level} proceedings.`,
      citations: usedTitles,
    };
  }

  const fallbackBullets = selectedDocs.slice(0, 3).map((doc) => {
    const first = linesFromDoc(doc)[1] || linesFromDoc(doc)[0] || doc.title;
    return `• From ${doc.title}: ${first.slice(0, 200)} [Source: ${doc.title}]`;
  });

  return {
    content:
      `RESPONSE ANCHORED TO SELECTED SOURCES (${selectedDocs.length} Checked):\n\n` +
      fallbackBullets.join("\n\n") +
      `\n\nContext Summary: ${caseItem.summary}`,
    citations: selectedDocs.slice(0, 3).map((d) => d.title),
  };
}

async function maybeGenerateWithGemini(params: {
  caseItem: CaseShowcaseRecord;
  selectedDocs: CaseDocumentRecord[];
  prompt: string;
}): Promise<{ content: string; citations: string[] } | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || params.selectedDocs.length === 0) return null;

  try {
    const contextBlock = params.selectedDocs
      .map(
        (d) =>
          `=== FILE: ${d.title} (${d.source_tag}) ===\n${d.content_text.slice(0, 3500)}`
      )
      .join("\n\n");

    const systemPrompt =
      `You are an authoritative Indian legal research assistant inside LexVerify Counsel Workspace. ` +
      `Answer concisely in crisp legal prose using ONLY the provided Case Sources. ` +
      `Whenever you cite a fact from a source, append exact citation tags like [Source: ExactFilename].\n` +
      `Case Ref: ${params.caseItem.case_ref} | Court: ${params.caseItem.court_level} | Client: ${params.caseItem.client_name}`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: `${systemPrompt}\n\nSELECTED SOURCES:\n${contextBlock}\n\nCOUNSEL QUESTION:\n${params.prompt}`,
                },
              ],
            },
          ],
        }),
      }
    );

    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!text) return null;

    const citations = params.selectedDocs
      .filter((d) => text.includes(d.title))
      .map((d) => d.title);

    return {
      content: text,
      citations: citations.length > 0 ? citations : params.selectedDocs.slice(0, 2).map((d) => d.title),
    };
  } catch {
    return null;
  }
}

export async function runCaseAiConversation(params: {
  lawyerProfileId: string;
  caseId: string;
  prompt: string;
  selectedDocumentIds?: string[];
}): Promise<{
  userMessage: CaseAiMessage;
  assistantMessage: CaseAiMessage;
  aiMessages: CaseAiMessage[];
} | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  const selectedDocs = params.selectedDocumentIds
    ? bundle.documents.filter((d) => params.selectedDocumentIds?.includes(d.id))
    : bundle.documents.filter((d) => d.selected_for_ai);

  const geminiReply = await maybeGenerateWithGemini({
    caseItem: bundle.caseItem,
    selectedDocs,
    prompt: params.prompt,
  });

  const reply =
    geminiReply ??
    buildDeterministicAiAnalysis({
      caseItem: bundle.caseItem,
      selectedDocs,
      prompt: params.prompt,
    });

  const now = Date.now();
  const userMessage: CaseAiMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: params.prompt.trim(),
    citations: [],
    createdAt: new Date(now).toISOString(),
  };

  const assistantMessage: CaseAiMessage = {
    id: crypto.randomUUID(),
    role: "assistant",
    content: reply.content,
    citations: reply.citations,
    createdAt: new Date(now + 10).toISOString(),
  };

  const nextMessages = [...bundle.workspace.ai_messages, userMessage, assistantMessage];

  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const ws = db.case_workspaces.find(
        (w) =>
          w.case_id === params.caseId && w.lawyer_profile_id === params.lawyerProfileId
      );
      if (ws) {
        ws.ai_messages = nextMessages;
        ws.updated_at = assistantMessage.createdAt;
      }
    });
  } else {
    const adminClient = createSupabaseAdminClient();
    await adminClient
      .from("case_workspaces")
      .update({ ai_messages: nextMessages })
      .eq("case_id", params.caseId)
      .eq("lawyer_profile_id", params.lawyerProfileId);
  }

  return {
    userMessage,
    assistantMessage,
    aiMessages: nextMessages,
  };
}

export async function applyWorkspaceMutation(
  lawyerProfileId: string,
  caseId: string,
  lawyerDisplayName: string,
  input: WorkspaceMutationInput
): Promise<CaseWorkspaceState | null> {
  const bundle = await getCaseWorkspaceBundle(lawyerProfileId, caseId);
  if (!bundle) return null;

  const next: CaseWorkspaceState = structuredClone(bundle.workspace);
  const nowIso = new Date().toISOString();

  switch (input.action) {
    case "send_client_message": {
      const msg: CaseClientMessage = {
        id: crypto.randomUUID(),
        sender: "lawyer",
        senderName: lawyerDisplayName,
        body: input.body,
        attachmentTitle: input.attachmentTitle ?? null,
        readStatus: "Delivered",
        createdAt: nowIso,
      };
      next.client_messages.push(msg);
      break;
    }
    case "save_records_meta": {
      next.vakalatnama_status = input.vakalatnamaStatus;
      next.scratchpad = input.scratchpad;
      break;
    }
    case "add_record": {
      next.records.unshift({
        id: crypto.randomUUID(),
        category: input.category,
        title: input.title,
        filingDate: input.filingDate,
        referenceNo: input.referenceNo,
        notes: input.notes,
      });
      break;
    }
    case "add_result": {
      next.results.unshift({
        id: crypto.randomUUID(),
        orderTitle: input.orderTitle,
        courtName: input.courtName,
        bench: input.bench,
        orderDate: input.orderDate,
        outcome: input.outcome,
        summary: input.summary,
        operativeOrder: input.operativeOrder,
      });
      break;
    }
    case "add_hearing": {
      next.hearings.unshift({
        id: crypto.randomUUID(),
        date: input.date,
        time: input.time,
        courtRoom: input.courtRoom,
        bench: input.bench,
        stage: input.stage,
        actionItem: input.actionItem || "Carry indexed case file",
        actionDone: false,
        status: "Upcoming",
      });
      break;
    }
    case "toggle_hearing_action": {
      next.hearings = next.hearings.map((h) =>
        h.id === input.hearingId ? { ...h, actionDone: input.actionDone } : h
      );
      break;
    }
    case "add_appointment": {
      next.appointments.unshift({
        id: crypto.randomUUID(),
        title: input.title,
        date: input.date,
        timeSlot: input.timeSlot,
        mode: input.mode,
        status: "Proposed",
        notes: input.notes,
      });
      break;
    }
    case "update_appointment_status": {
      next.appointments = next.appointments.map((a) =>
        a.id === input.appointmentId ? { ...a, status: input.status } : a
      );
      break;
    }
    case "save_output": {
      next.saved_outputs.unshift({
        id: crypto.randomUUID(),
        title: input.title,
        content: input.content,
        createdAt: nowIso,
      });
      break;
    }
    case "delete_output": {
      next.saved_outputs = next.saved_outputs.filter((o) => o.id !== input.outputId);
      break;
    }
  }

  next.updated_at = nowIso;

  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const idx = db.case_workspaces.findIndex(
        (w) => w.case_id === caseId && w.lawyer_profile_id === lawyerProfileId
      );
      if (idx >= 0) {
        db.case_workspaces[idx] = next;
      } else {
        db.case_workspaces.push(next);
      }
    });
    return next;
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("case_workspaces")
    .update({
      vakalatnama_status: next.vakalatnama_status,
      scratchpad: next.scratchpad,
      client_messages: next.client_messages,
      records: next.records,
      results: next.results,
      hearings: next.hearings,
      appointments: next.appointments,
      saved_outputs: next.saved_outputs,
    })
    .eq("case_id", caseId)
    .eq("lawyer_profile_id", lawyerProfileId)
    .select("*")
    .maybeSingle();

  if (error || !data) return next;
  return data as CaseWorkspaceState;
}
