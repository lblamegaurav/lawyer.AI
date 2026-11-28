import crypto from "node:crypto";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";
import type {
  CaseAiMessage,
  CaseClientMessage,
  CaseDocumentRecord,
  CaseWorkspaceState,
  ClientAiConversationRecord,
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
import {
  generateGeminiText,
  isGeminiConfigured,
} from "@/lib/ai/gemini";
import { extractDocumentText } from "@/lib/ai/document-extractor";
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
      // Load ALL documents belonging to this verified-owned case (including any client uploads)
      let docs = db.case_documents.filter((d) => d.case_id === caseId);
      for (const d of docs) {
        if (!d.lawyer_profile_id) {
          d.lawyer_profile_id = lawyerProfileId;
        }
      }
      if (docs.length === 0) {
        docs = buildCaseDocumentsSeed(ownedCase, lawyerProfileId);
        db.case_documents.push(...docs);
      }

      let workspace = db.case_workspaces.find((w) => w.case_id === caseId);
      if (workspace && !workspace.lawyer_profile_id) {
        workspace.lawyer_profile_id = lawyerProfileId;
      }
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
      .order("created_at", { ascending: true }),
    adminClient
      .from("case_workspaces")
      .select("*")
      .eq("case_id", caseId)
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
  const ownedCase = await getOwnedCaseRecord(lawyerProfileId, caseId);
  if (!ownedCase) return null;

  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const target = db.case_documents.find(
        (d) => d.id === docId && d.case_id === caseId
      );
      if (!target) return null;
      if (!target.lawyer_profile_id) target.lawyer_profile_id = lawyerProfileId;
      target.selected_for_ai = selectedForAi;
      target.updated_at = new Date().toISOString();
      return { ...target };
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data, error } = await adminClient
    .from("case_documents")
    .update({ selected_for_ai: selectedForAi, lawyer_profile_id: lawyerProfileId })
    .eq("id", docId)
    .eq("case_id", caseId)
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

  let extractedText = params.validated.extractedText;
  let extractionStatus: "completed" | "failed" = "completed";
  let extractionError: string | null = null;
  try {
    extractedText = await extractDocumentText(
      params.validated.buffer,
      params.validated.sanitizedOriginalName
    );
  } catch (err) {
    extractionStatus = "failed";
    extractionError = err instanceof Error ? err.message : "Extraction failed.";
  }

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
      content_text: extractedText,
      storage_bucket: "local-vault",
      storage_path: storagePath,
      extraction_status: extractionStatus,
      extraction_error: extractionError,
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
      content_text: extractedText,
      storage_bucket: storageBucket,
      storage_path: storagePath,
      extraction_status: extractionStatus,
      extraction_error: extractionError,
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
  workspace: CaseWorkspaceState;
  prompt: string;
  history: CaseAiMessage[];
  focusedDocumentName?: string;
}): Promise<{ content: string; citations: string[] } | null> {
  if (process.env.VITEST === "true" || !isGeminiConfigured()) {
    return null;
  }

  try {
    const contextBlock =
      params.selectedDocs.length > 0
        ? params.selectedDocs
            .map(
              (d) =>
                `=== FILE: ${d.title} (${d.source_tag}) ===\n${d.content_text}`
            )
            .join("\n\n")
        : "No individual source files checked; rely on Case Summary and Direct Client Chat below.";

    const clientTalkBlock = params.workspace.client_messages
      .filter((m) => !m.deletedForLawyer && !m.deletedForEveryone)
      .map((m) => `[${m.sender.toUpperCase()} - ${m.senderName}]: ${m.body}`)
      .join("\n");

    const historyText = params.history
      .slice(-30)
      .map((m) => `${m.role === "user" ? "Lawyer" : "Assistant"}: ${m.content}`)
      .join("\n\n");

    const qaBlock =
      params.caseItem.intake_answers && params.caseItem.intake_answers.length > 0
        ? `\nINTAKE Q&A:\n${params.caseItem.intake_answers
            .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
            .join("\n")}`
        : "";

    const focusNote = params.focusedDocumentName
      ? `\nThe lawyer selected document "${params.focusedDocumentName}" as primary focus.`
      : "";

    const fullPrompt = `You are LexVerify AI Counsel Assistant inside a verified Indian advocate's workspace.

STRICT RULES:
1. Reply naturally, clearly, and thoroughly without artificial word or length limits. If the counsel greets you or asks to summarize all talks/documents, answer directly and helpfully anchored in the case record.
2. Analyze the complete text of all selected sources and client-lawyer conversations below.
3. Highlight discrepancies, timelines, statutory obligations, or missing proof clearly.
4. Do NOT fabricate statutes, dates, or case law.
5. Cite source filenames cleanly using [Source: ExactFilename] whenever referring to a file.${focusNote}

CASE: ${params.caseItem.case_ref} | ${params.caseItem.title} | ${params.caseItem.court_level}
CLIENT: ${params.caseItem.client_name} (${params.caseItem.client_city})
SUMMARY: ${params.caseItem.summary}${qaBlock}

SELECTED SOURCES (FULL CONTENT):
${contextBlock}

DIRECT CLIENT–LAWYER TALK:
${clientTalkBlock || "No direct messages yet."}

PREVIOUS AI TALK:
${historyText || "None"}

COUNSEL QUESTION:
${params.prompt}`;

    const text = await generateGeminiText(fullPrompt, 60000);
    if (!text) return null;

    const citations = params.selectedDocs
      .filter((d) => text.includes(d.title))
      .map((d) => d.title);

    return {
      content: text,
      citations:
        citations.length > 0
          ? citations
          : params.selectedDocs.slice(0, 2).map((d) => d.title),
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
  focusedDocumentName?: string;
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
    workspace: bundle.workspace,
    prompt: params.prompt,
    history: bundle.workspace.ai_messages,
    focusedDocumentName: params.focusedDocumentName,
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
      next.client_messages = next.client_messages.map((m) =>
        m.sender === "client" ? { ...m, readStatus: "Read" } : m
      );
      next.client_messages.push(msg);
      break;
    }
    case "delete_client_message": {
      next.client_messages = next.client_messages.map((m) => {
        if (m.id !== input.messageId) return m;
        if (input.mode === "for_everyone" && m.sender === "lawyer") {
          return {
            ...m,
            body: "Message deleted",
            attachmentTitle: null,
            deletedForEveryone: true,
            deletedAt: nowIso,
          };
        }
        return {
          ...m,
          deletedForLawyer: true,
        };
      });
      break;
    }
    case "mark_client_messages_read": {
      next.client_messages = next.client_messages.map((m) =>
        m.sender === "client" ? { ...m, readStatus: "Read" } : m
      );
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
        isPrivate: input.isPrivate ?? false,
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

function buildCaseFullContextString(bundle: CaseWorkspaceBundle): string {
  const { caseItem, documents, workspace } = bundle;
  const qaText = (caseItem.intake_answers ?? [])
    .map((qa, i) => `Q${i + 1}: ${qa.question}\nA${i + 1}: ${qa.answer}`)
    .join("\n\n");
  const docsText = documents
    .map((d) => `--- ${d.title} (${d.source_tag}) ---\n${d.content_text}`)
    .join("\n\n");
  const msgText = workspace.client_messages
    .map((m) => `[${m.sender.toUpperCase()}]: ${m.body}`)
    .join("\n");

  return [
    `CASE TITLE: ${caseItem.title}`,
    `CASE REF: ${caseItem.case_ref}`,
    `PRACTICE AREA: ${caseItem.practice_area}`,
    `COURT LEVEL: ${caseItem.court_level}`,
    `CLIENT: ${caseItem.client_name} (${caseItem.client_city})`,
    "",
    "SUMMARY:",
    caseItem.summary,
    "",
    "KEY FACTS:",
    caseItem.key_facts.join("\n") || "Not provided.",
    "",
    "INTAKE QUESTIONS & ANSWERS:",
    qaText || "Not provided.",
    "",
    "CASE DOCUMENTS:",
    docsText || "No documents attached.",
    "",
    "CLIENT MESSAGES:",
    msgText || "No messages yet.",
  ].join("\n");
}

export async function generateLawyerCaseOverview(params: {
  lawyerProfileId: string;
  caseId: string;
  regenerate?: boolean;
}): Promise<{ overview: string; updatedAt: string } | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  if (!params.regenerate && bundle.workspace.ai_overview) {
    return {
      overview: bundle.workspace.ai_overview,
      updatedAt:
        bundle.workspace.ai_overview_updated_at ?? bundle.workspace.updated_at,
    };
  }

  const fullContext = buildCaseFullContextString(bundle);
  let overview = "";
  if (isGeminiConfigured() && process.env.VITEST !== "true") {
    const prompt = `Generate a crisp, structured working Case Overview for the assigned lawyer based ONLY on the record below. Do NOT invent facts; mark missing details as "Not provided".

Use these 14 headings:
1. Case Title
2. Case Category
3. Client Information
4. Brief Case Summary
5. Detailed Facts
6. Chronological Timeline
7. Main Issues
8. Parties Involved
9. Evidence & Uploaded Documents
10. Important Dates
11. Missing Information
12. Potential Inconsistencies
13. Questions for Client
14. Points Requiring Lawyer Review

=== CASE RECORD ===
${fullContext}`;
    overview = await generateGeminiText(prompt, 25000);
  } else {
    overview = [
      `1. Case Title: ${bundle.caseItem.title}`,
      `2. Case Category: ${bundle.caseItem.practice_area}`,
      `3. Client Information: ${bundle.caseItem.client_name} (${bundle.caseItem.client_city})`,
      `4. Brief Summary: ${bundle.caseItem.summary}`,
      `5. Key Facts: ${bundle.caseItem.key_facts.join("; ") || "Not provided"}`,
      `6. Documents: ${bundle.documents.map((d) => d.title).join(", ") || "None"}`,
      `7. Next Review: Verify limitation, jurisdiction, and original exhibits with client.`,
    ].join("\n\n");
  }

  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const ws = db.case_workspaces.find(
        (w) => w.case_id === params.caseId && w.lawyer_profile_id === params.lawyerProfileId
      );
      if (ws) {
        ws.ai_overview = overview;
        ws.ai_overview_updated_at = nowIso;
        ws.updated_at = nowIso;
      }
    });
  } else {
    const adminClient = createSupabaseAdminClient();
    await adminClient
      .from("case_workspaces")
      .update({ ai_overview: overview, ai_overview_updated_at: nowIso })
      .eq("case_id", params.caseId)
      .eq("lawyer_profile_id", params.lawyerProfileId);
  }

  return { overview, updatedAt: nowIso };
}

export async function generateLawyerCaseAnalysis(params: {
  lawyerProfileId: string;
  caseId: string;
  regenerate?: boolean;
}): Promise<{ analysis: string; updatedAt: string } | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  if (!params.regenerate && bundle.workspace.ai_analysis) {
    return {
      analysis: bundle.workspace.ai_analysis,
      updatedAt:
        bundle.workspace.ai_analysis_updated_at ?? bundle.workspace.updated_at,
    };
  }

  const fullContext = buildCaseFullContextString(bundle);
  let analysis = "";
  if (isGeminiConfigured() && process.env.VITEST !== "true") {
    const prompt = `Provide a concise Initial AI Case Analysis for the assigned advocate based ONLY on the record below. Do NOT invent statutes or citations; note that authorities require counsel verification.

Cover concisely:
- What appears to have happened
- Central legal issue
- Strongest supporting documents
- Missing evidence or gaps
- Priority next steps

=== CASE RECORD ===
${fullContext}`;
    analysis = await generateGeminiText(prompt, 25000);
  } else {
    analysis = [
      `Central Issue (${bundle.caseItem.case_ref}): ${bundle.caseItem.summary}`,
      `Available Evidence (${bundle.documents.length}): ${bundle.documents
        .map((d) => d.title)
        .join(", ")}`,
      `Suggested Next Steps: Cross-check signed originals and finalize next hearing strategy.`,
    ].join("\n\n");
  }

  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const ws = db.case_workspaces.find(
        (w) => w.case_id === params.caseId && w.lawyer_profile_id === params.lawyerProfileId
      );
      if (ws) {
        ws.ai_analysis = analysis;
        ws.ai_analysis_updated_at = nowIso;
        ws.updated_at = nowIso;
      }
    });
  } else {
    const adminClient = createSupabaseAdminClient();
    await adminClient
      .from("case_workspaces")
      .update({ ai_analysis: analysis, ai_analysis_updated_at: nowIso })
      .eq("case_id", params.caseId)
      .eq("lawyer_profile_id", params.lawyerProfileId);
  }

  return { analysis, updatedAt: nowIso };
}

export async function extractOwnedCaseDocument(params: {
  lawyerProfileId: string;
  caseId: string;
  docId: string;
}): Promise<CaseDocumentRecord | null> {
  const fileData = await readOwnedCaseDocumentBinary(
    params.lawyerProfileId,
    params.caseId,
    params.docId
  );
  if (!fileData) return null;

  const { doc, buffer } = fileData;
  let extractedText = doc.content_text;
  let status: "completed" | "failed" = "completed";
  let errMsg: string | null = null;

  if (doc.storage_path) {
    try {
      extractedText = await extractDocumentText(buffer, doc.title);
    } catch (err) {
      status = "failed";
      errMsg = err instanceof Error ? err.message : "Extraction failed.";
    }
  }

  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const target = db.case_documents.find(
        (d) => d.id === params.docId && d.case_id === params.caseId
      );
      if (!target) return null;
      if (!target.lawyer_profile_id) {
        target.lawyer_profile_id = params.lawyerProfileId;
      }
      target.content_text = extractedText;
      target.extraction_status = status;
      target.extraction_error = errMsg;
      target.selected_for_ai = true;
      target.updated_at = nowIso;
      return { ...target };
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient
    .from("case_documents")
    .update({
      lawyer_profile_id: params.lawyerProfileId,
      content_text: extractedText,
      extraction_status: status,
      extraction_error: errMsg,
      selected_for_ai: true,
    })
    .eq("id", params.docId)
    .eq("case_id", params.caseId)
    .select("*")
    .maybeSingle();

  return (data as CaseDocumentRecord | null) ?? null;
}

export async function generateUnifiedTalkSummary(params: {
  lawyerProfileId: string;
  caseId: string;
  regenerate?: boolean;
}): Promise<{ summary: string; updatedAt: string } | null> {
  const bundle = await getCaseWorkspaceBundle(params.lawyerProfileId, params.caseId);
  if (!bundle) return null;

  if (!params.regenerate && bundle.workspace.ai_talk_summary) {
    return {
      summary: bundle.workspace.ai_talk_summary,
      updatedAt:
        bundle.workspace.ai_talk_summary_updated_at ?? bundle.workspace.updated_at,
    };
  }

  let clientAiThreads: ClientAiConversationRecord[] = [];
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    clientAiThreads = db.client_ai_conversations.filter(
      (c) => c.case_id === params.caseId
    );
  } else {
    const adminClient = createSupabaseAdminClient();
    const { data } = await adminClient
      .from("client_ai_conversations")
      .select("*")
      .eq("case_id", params.caseId)
      .order("updated_at", { ascending: true });
    clientAiThreads = (data ?? []) as ClientAiConversationRecord[];
  }

  const directTalkLines = bundle.workspace.client_messages
    .filter((m) => !m.deletedForLawyer && !m.deletedForEveryone)
    .map(
      (m) =>
        `[${m.createdAt.slice(0, 16)}] ${m.sender.toUpperCase()} (${m.senderName}): ${m.body}` +
        (m.attachmentTitle ? ` [Attached: ${m.attachmentTitle}]` : "")
    );

  const lawyerAiLines = bundle.workspace.ai_messages.map(
    (m) =>
      `[${m.createdAt.slice(0, 16)}] ${m.role === "user" ? "COUNSEL" : "GEMINI_COUNSEL_BOT"}: ${m.content}`
  );

  const clientBotLines = clientAiThreads.flatMap((conv) =>
    conv.messages.map(
      (m) =>
        `[${m.createdAt.slice(0, 16)}] ${m.role === "user" ? "CLIENT_ASK_AI" : "CLIENT_AI_BOT"}: ${m.content}`
    )
  );

  const fullContext = buildCaseFullContextString(bundle);

  let summary = "";
  if (isGeminiConfigured() && process.env.VITEST !== "true") {
    const prompt = `Produce a clear, structured "Unified User & AI Conversation Summary" for the assigned Indian advocate combining EVERY conversation thread across Direct Client–Lawyer Talk, Client–AI Bot Questions, Counsel–Gemini Research Chat, and Client Uploaded Documents.

Use these 5 crisp headings:
1. Client Concerns & Direct Chat Takeaways
2. Questions Client Asked the AI Bot
3. Counsel–Gemini Research Highlights
4. Shared Documents Referenced in Talk
5. Agreed Actions, Hearings & Pending Next Steps

=== CASE & DOCUMENTS CONTEXT ===
${fullContext}

=== DIRECT CLIENT–LAWYER CHAT (${directTalkLines.length} messages) ===
${directTalkLines.join("\n") || "No direct messages yet."}

=== COUNSEL–GEMINI AI CHAT (${lawyerAiLines.length} messages) ===
${lawyerAiLines.join("\n") || "No counsel AI messages yet."}

=== CLIENT–AI BOT CHAT (${clientBotLines.length} messages) ===
${clientBotLines.join("\n") || "No client AI bot queries yet."}`;

    summary = await generateGeminiText(prompt, 60000);
  } else {
    summary = [
      `UNIFIED TALK & AI SUMMARY · ${bundle.caseItem.case_ref}`,
      "",
      `1. Client–Lawyer Direct Talk (${directTalkLines.length} message(s)):`,
      directTalkLines.slice(-6).join("\n") || "No direct messages recorded yet.",
      "",
      `2. Client–AI Bot Topics (${clientBotLines.length} message(s)):`,
      clientBotLines.slice(-6).join("\n") || "No client AI bot queries yet.",
      "",
      `3. Counsel–Gemini Chat (${lawyerAiLines.length} message(s)):`,
      lawyerAiLines.slice(-4).join("\n") || "No AI research prompts yet.",
      "",
      `4. Shared Client Resources (${bundle.documents.filter((d) => d.source_tag === "Client Upload").length}):`,
      bundle.documents
        .filter((d) => d.source_tag === "Client Upload")
        .map((d) => `• ${d.title}`)
        .join("\n") || "None uploaded yet.",
      "",
      "5. Next Scheduled Actions:",
      `• Hearings: ${bundle.workspace.hearings.length} | Appointments: ${bundle.workspace.appointments.length}`,
    ].join("\n");
  }

  const nowIso = new Date().toISOString();
  if (!isSupabaseConfigured()) {
    await mutateLocalDb((db) => {
      const ws = db.case_workspaces.find((w) => w.case_id === params.caseId);
      if (ws) {
        ws.ai_talk_summary = summary;
        ws.ai_talk_summary_updated_at = nowIso;
        ws.updated_at = nowIso;
      }
    });
  } else {
    const adminClient = createSupabaseAdminClient();
    await adminClient
      .from("case_workspaces")
      .update({
        ai_talk_summary: summary,
        ai_talk_summary_updated_at: nowIso,
      })
      .eq("case_id", params.caseId);
  }

  return { summary, updatedAt: nowIso };
}
