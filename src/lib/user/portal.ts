import crypto from "node:crypto";
import type { AuthenticatedClientUser } from "@/lib/auth/user-session";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import { inferCourtLevelForCategory } from "@/lib/cases/intake";
import type {
  CaseAppointmentEntry,
  CaseClientMessage,
  CaseDocumentRecord,
  CaseWorkspaceState,
  ClientAiConversationRecord,
  ClientAiMessage,
} from "@/lib/cases/types";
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
import { extractDocumentText } from "@/lib/ai/document-extractor";
import { generateGeminiText, isGeminiConfigured } from "@/lib/ai/gemini";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CreateUserCaseInput } from "@/lib/validation/user";

export interface PublicVerifiedLawyer {
  id: string;
  fullName: string;
  stateBarCouncil: string;
  barEnrollmentNumber: string;
  experienceYears: number;
  specialty: string;
  caseCategories: string[];
  courtLevels: string[];
  sessionFeeInr: number;
  officeCity: string | null;
  bio: string | null;
  languagesSpoken: string[];
  rating: number;
}

export interface ClientCaseDocumentSummary {
  id: string;
  title: string;
  docType: "pdf" | "docx" | "image" | "note";
  mimeType: string;
  fileSizeBytes: number;
  sourceTag: "Client Upload" | "Lawyer Note";
  contentText: string;
  extractionStatus: "pending" | "completed" | "failed";
  createdAt: string;
}

export interface ClientCaseRecord {
  id: string;
  caseRef: string;
  title: string;
  description: string;
  category: string;
  status: "new_inquiry" | "active" | "closed";
  courtLevel: string;
  receivedAt: string;
  assignedLawyer: PublicVerifiedLawyer | null;
  answers: Array<{ question: string; answer: string }>;
  documents: ClientCaseDocumentSummary[];
  messages: CaseClientMessage[];
  appointments: CaseAppointmentEntry[];
}

function mapLawyerProjection(params: {
  id: string;
  fullName: string;
  stateBarCouncil: string;
  barEnrollmentNumber: string;
  yearOfEnrollment: number;
  caseCategories: string[];
  courtLevels: string[];
  sessionFeeInr?: number | null;
  officeCity?: string | null;
  bio?: string | null;
  languagesSpoken: string[];
  rating?: number;
}): PublicVerifiedLawyer {
  const currentYear = new Date().getFullYear();
  return {
    id: params.id,
    fullName: /^adv\.?\s/i.test(params.fullName)
      ? params.fullName
      : `Adv. ${params.fullName}`,
    stateBarCouncil: params.stateBarCouncil,
    barEnrollmentNumber: params.barEnrollmentNumber,
    experienceYears: Math.max(1, currentYear - params.yearOfEnrollment),
    specialty: params.caseCategories[0] || "Civil & Commercial Litigation",
    caseCategories: params.caseCategories,
    courtLevels: params.courtLevels,
    sessionFeeInr: params.sessionFeeInr ?? 2500,
    officeCity: params.officeCity ?? null,
    bio: params.bio ?? null,
    languagesSpoken: params.languagesSpoken,
    rating: Number(params.rating ?? 4.8),
  };
}

export async function listVerifiedLawyersForUser(): Promise<PublicVerifiedLawyer[]> {
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    return db.lawyer_profiles
      .filter((p) => p.verification_status === "active")
      .map((profile) => {
        const user = db.users.find((u) => u.id === profile.user_id);
        return mapLawyerProjection({
          id: profile.id,
          fullName: user?.full_name || "Verified Advocate",
          stateBarCouncil: profile.state_bar_council,
          barEnrollmentNumber: profile.bar_enrollment_number,
          yearOfEnrollment: profile.year_of_enrollment,
          caseCategories: profile.case_categories,
          courtLevels: profile.court_levels,
          sessionFeeInr: profile.session_fee_inr,
          officeCity: profile.office_city,
          bio: profile.bio,
          languagesSpoken: profile.languages_spoken,
          rating: profile.rating,
        });
      });
  }

  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient
    .from("lawyer_profiles")
    .select(
      "id, user_id, state_bar_council, bar_enrollment_number, year_of_enrollment, case_categories, court_levels, session_fee_inr, office_city, bio, languages_spoken, rating, users(full_name)"
    )
    .eq("verification_status", "active")
    .order("verified_at", { ascending: false });

  return (data ?? []).map((row) => {
    const joinedUser = Array.isArray(row.users) ? row.users[0] : row.users;
    return mapLawyerProjection({
      id: row.id,
      fullName: joinedUser?.full_name || "Verified Advocate",
      stateBarCouncil: row.state_bar_council,
      barEnrollmentNumber: row.bar_enrollment_number,
      yearOfEnrollment: row.year_of_enrollment,
      caseCategories: row.case_categories ?? [],
      courtLevels: row.court_levels ?? [],
      sessionFeeInr: row.session_fee_inr,
      officeCity: row.office_city,
      bio: row.bio,
      languagesSpoken: row.languages_spoken ?? [],
      rating: row.rating,
    });
  });
}

function buildClientCaseProjection(params: {
  caseRow: CaseShowcaseRecord;
  docs: CaseDocumentRecord[];
  workspace: CaseWorkspaceState | null;
  lawyersMap: Map<string, PublicVerifiedLawyer>;
}): ClientCaseRecord {
  const { caseRow, docs, workspace, lawyersMap } = params;
  return {
    id: caseRow.id,
    caseRef: caseRow.case_ref,
    title: caseRow.title,
    description: caseRow.summary,
    category: caseRow.practice_area,
    status: caseRow.status,
    courtLevel: caseRow.court_level,
    receivedAt: caseRow.received_at,
    assignedLawyer: caseRow.lawyer_profile_id
      ? lawyersMap.get(caseRow.lawyer_profile_id) ?? null
      : null,
    answers: caseRow.intake_answers ?? [],
    documents: docs.map((d) => ({
      id: d.id,
      title: d.title,
      docType: d.doc_type,
      mimeType: d.mime_type,
      fileSizeBytes: d.file_size_bytes,
      sourceTag: d.source_tag,
      contentText: d.content_text,
      extractionStatus: d.extraction_status ?? "completed",
      createdAt: d.created_at,
    })),
    messages: workspace?.client_messages ?? [],
    appointments: workspace?.appointments ?? [],
  };
}

export async function getClientUserCases(
  clientUserId: string
): Promise<ClientCaseRecord[]> {
  const lawyers = await listVerifiedLawyersForUser();
  const lawyersMap = new Map(lawyers.map((l) => [l.id, l]));

  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const myCases = db.cases_showcase
      .filter((c) => c.client_user_id === clientUserId)
      .sort((a, b) => b.received_at.localeCompare(a.received_at));

    return myCases.map((caseRow) => {
      const docs = db.case_documents.filter((d) => d.case_id === caseRow.id);
      const workspace =
        db.case_workspaces.find((w) => w.case_id === caseRow.id) ?? null;
      return buildClientCaseProjection({ caseRow, docs, workspace, lawyersMap });
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data: caseRows } = await adminClient
    .from("cases_showcase")
    .select("*")
    .eq("client_user_id", clientUserId)
    .order("received_at", { ascending: false });

  const myCases = (caseRows ?? []) as CaseShowcaseRecord[];
  if (myCases.length === 0) return [];

  const caseIds = myCases.map((c) => c.id);
  const [docsRes, wsRes] = await Promise.all([
    adminClient
      .from("case_documents")
      .select("*")
      .in("case_id", caseIds)
      .order("created_at", { ascending: true }),
    adminClient.from("case_workspaces").select("*").in("case_id", caseIds),
  ]);

  const docsByCase = new Map<string, CaseDocumentRecord[]>();
  for (const doc of (docsRes.data ?? []) as CaseDocumentRecord[]) {
    const arr = docsByCase.get(doc.case_id) ?? [];
    arr.push(doc);
    docsByCase.set(doc.case_id, arr);
  }

  const wsByCase = new Map<string, CaseWorkspaceState>();
  for (const ws of (wsRes.data ?? []) as CaseWorkspaceState[]) {
    wsByCase.set(ws.case_id, ws);
  }

  return myCases.map((caseRow) =>
    buildClientCaseProjection({
      caseRow,
      docs: docsByCase.get(caseRow.id) ?? [],
      workspace: wsByCase.get(caseRow.id) ?? null,
      lawyersMap,
    })
  );
}

export async function createClientUserCase(params: {
  clientUser: AuthenticatedClientUser;
  input: CreateUserCaseInput;
  attachments: ValidatedCaseAttachment[];
}): Promise<ClientCaseRecord> {
  const { clientUser, input, attachments } = params;
  const activeLawyers = await listVerifiedLawyersForUser();

  let targetLawyerId: string | null = input.selectedLawyerProfileId ?? null;
  if (targetLawyerId) {
    const existsActive = activeLawyers.some((l) => l.id === targetLawyerId);
    if (!existsActive) {
      throw new Error("Selected advocate is not currently active.");
    }
  } else if (activeLawyers.length === 1) {
    targetLawyerId = activeLawyers[0].id;
  }

  const nowIso = new Date().toISOString();
  const caseId = crypto.randomUUID();
  const caseRef = `LEX-${new Date().getFullYear()}-${String(
    Math.floor(1000 + Math.random() * 9000)
  )}`;
  const clientDisplayName =
    clientUser.fullName?.trim() || clientUser.email.split("@")[0] || "Client";
  const courtLevel = inferCourtLevelForCategory(input.category);
  const keyFacts = input.answers.map((qa) => `${qa.question} -> ${qa.answer}`);

  const intakeText = [
    `CLIENT INTAKE RECORD · ${caseRef}`,
    `Client: ${clientDisplayName} (${clientUser.email})`,
    `Category: ${input.category} · Forum: ${courtLevel}`,
    "",
    "MATTER DESCRIPTION:",
    input.description,
    "",
    ...(input.answers.length > 0
      ? [
          "INTAKE ANSWERS:",
          ...input.answers.map((qa, i) => `${i + 1}. ${qa.question}\n   Answer: ${qa.answer}`),
        ]
      : []),
  ].join("\n");

  const storedFilesMeta: Array<{
    attachment: ValidatedCaseAttachment;
    storageBucket: string;
    storagePath: string;
    extractedText: string;
    extractionStatus: "completed" | "failed";
    extractionError: string | null;
  }> = [];

  for (const att of attachments) {
    let extractedText = att.extractedText;
    let extractionStatus: "completed" | "failed" = "completed";
    let extractionError: string | null = null;
    try {
      extractedText = await extractDocumentText(att.buffer, att.sanitizedOriginalName);
    } catch (err) {
      extractionStatus = "failed";
      extractionError = err instanceof Error ? err.message : "Extraction failed.";
    }

    const storagePath = buildPrivateStoragePath(
      clientUser.id,
      "case_source",
      att.extension
    );
    if (!isSupabaseConfigured()) {
      await writeVaultFile(storagePath, att.buffer);
      storedFilesMeta.push({
        attachment: att,
        storageBucket: "local-vault",
        storagePath,
        extractedText,
        extractionStatus,
        extractionError,
      });
    } else {
      const adminClient = createSupabaseAdminClient();
      const { storageBucket } = getServiceSupabaseEnv();
      const up = await adminClient.storage
        .from(storageBucket)
        .upload(storagePath, att.buffer, {
          contentType: att.mimeType,
          upsert: false,
        });
      if (up.error) {
        throw new Error(`Document upload failed: ${up.error.message}`);
      }
      storedFilesMeta.push({
        attachment: att,
        storageBucket,
        storagePath,
        extractedText,
        extractionStatus,
        extractionError,
      });
    }
  }

  const initialDocsToCreate: CaseDocumentRecord[] = [
    ...storedFilesMeta.map((item) => ({
      id: crypto.randomUUID(),
      case_id: caseId,
      lawyer_profile_id: targetLawyerId ?? "",
      client_user_id: clientUser.id,
      title: item.attachment.sanitizedOriginalName,
      doc_type: item.attachment.docType,
      mime_type: item.attachment.mimeType,
      file_size_bytes: item.attachment.sizeBytes,
      source_tag: "Client Upload" as const,
      selected_for_ai: true,
      content_text: item.extractedText,
      storage_bucket: item.storageBucket,
      storage_path: item.storagePath,
      extraction_status: item.extractionStatus,
      extraction_error: item.extractionError,
      created_at: nowIso,
      updated_at: nowIso,
    })),
    {
      id: crypto.randomUUID(),
      case_id: caseId,
      lawyer_profile_id: targetLawyerId ?? "",
      client_user_id: clientUser.id,
      title: `Client_Intake_${caseRef}.txt`,
      doc_type: "note",
      mime_type: "text/plain",
      file_size_bytes: Buffer.byteLength(intakeText, "utf8"),
      source_tag: "Client Upload",
      selected_for_ai: true,
      content_text: intakeText,
      storage_bucket: null,
      storage_path: null,
      created_at: nowIso,
      updated_at: nowIso,
    },
  ];

  const firstFileTitle =
    storedFilesMeta[0]?.attachment.sanitizedOriginalName ?? null;

  const initialWorkspaceSeed: CaseWorkspaceState = {
    case_id: caseId,
    lawyer_profile_id: targetLawyerId ?? "",
    client_user_id: clientUser.id,
    vakalatnama_status: "Not Filed",
    scratchpad: "",
    ai_messages: [
      {
        id: crypto.randomUUID(),
        role: "assistant",
        content:
          `New client inquiry ${caseRef} submitted by ${clientDisplayName}. ` +
          `${input.description}`,
        citations: initialDocsToCreate.map((d) => d.title),
        createdAt: nowIso,
      },
    ],
    client_messages: [
      {
        id: crypto.randomUUID(),
        sender: "client",
        senderName: clientDisplayName,
        body: input.description,
        attachmentTitle: firstFileTitle,
        readStatus: "Delivered",
        createdAt: nowIso,
      },
    ],
    records: [
      {
        id: crypto.randomUUID(),
        category: "Evidence Log",
        title: `Client Intake Submission (${caseRef})`,
        filingDate: nowIso.slice(0, 10),
        referenceNo: `${caseRef}-INTAKE`,
        notes: `${storedFilesMeta.length} uploaded file(s) & ${input.answers.length} intake response(s).`,
      },
    ],
    results: [],
    hearings: [],
    appointments: [],
    saved_outputs: [
      {
        id: crypto.randomUUID(),
        title: `Intake Brief · ${caseRef}`,
        content: input.description,
        createdAt: nowIso,
      },
    ],
    created_at: nowIso,
    updated_at: nowIso,
  };

  if (!isSupabaseConfigured()) {
    const newRow: CaseShowcaseRecord = {
      id: caseId,
      lawyer_profile_id: targetLawyerId,
      client_user_id: clientUser.id,
      case_ref: caseRef,
      title: input.title,
      client_name: clientDisplayName,
      client_city: input.city?.trim() || "India",
      practice_area: input.category,
      received_at: nowIso,
      court_level: courtLevel,
      status: "new_inquiry",
      summary: input.description,
      key_facts: keyFacts,
      intake_answers: input.answers,
      is_showcase: false,
      created_at: nowIso,
      updated_at: nowIso,
    };

    await mutateLocalDb((db) => {
      db.cases_showcase.push(newRow);
      db.case_documents.push(...initialDocsToCreate);
      db.case_workspaces.push(initialWorkspaceSeed);
    });

    const lawyersMap = new Map(activeLawyers.map((l) => [l.id, l]));
    return buildClientCaseProjection({
      caseRow: newRow,
      docs: initialDocsToCreate,
      workspace: initialWorkspaceSeed,
      lawyersMap,
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data: insertedCase, error: caseErr } = await adminClient
    .from("cases_showcase")
    .insert({
      id: caseId,
      lawyer_profile_id: targetLawyerId,
      client_user_id: clientUser.id,
      case_ref: caseRef,
      title: input.title,
      client_name: clientDisplayName,
      client_city: input.city?.trim() || "India",
      practice_area: input.category,
      received_at: nowIso,
      court_level: courtLevel,
      status: "new_inquiry",
      summary: input.description,
      key_facts: keyFacts,
      intake_answers: input.answers,
      is_showcase: false,
    })
    .select("*")
    .single();

  if (caseErr || !insertedCase) {
    throw new Error(caseErr?.message ?? "Failed to create case.");
  }

  await adminClient.from("case_documents").insert(
    initialDocsToCreate.map((d) => ({
      id: d.id,
      case_id: caseId,
      lawyer_profile_id: targetLawyerId,
      client_user_id: clientUser.id,
      title: d.title,
      doc_type: d.doc_type,
      mime_type: d.mime_type,
      file_size_bytes: d.file_size_bytes,
      source_tag: d.source_tag,
      selected_for_ai: true,
      content_text: d.content_text,
      storage_bucket: d.storage_bucket,
      storage_path: d.storage_path,
    }))
  );

  await adminClient.from("case_workspaces").insert({
    case_id: caseId,
    lawyer_profile_id: targetLawyerId,
    client_user_id: clientUser.id,
    vakalatnama_status: "Not Filed",
    scratchpad: "",
    ai_messages: initialWorkspaceSeed.ai_messages,
    client_messages: initialWorkspaceSeed.client_messages,
    records: initialWorkspaceSeed.records,
    results: [],
    hearings: [],
    appointments: [],
    saved_outputs: initialWorkspaceSeed.saved_outputs,
  });

  const lawyersMap = new Map(activeLawyers.map((l) => [l.id, l]));
  return buildClientCaseProjection({
    caseRow: insertedCase as CaseShowcaseRecord,
    docs: initialDocsToCreate,
    workspace: initialWorkspaceSeed,
    lawyersMap,
  });
}

export async function sendClientMessageToLawyer(params: {
  clientUser: AuthenticatedClientUser;
  caseId: string;
  body: string;
}): Promise<CaseClientMessage | null> {
  const { clientUser, caseId, body } = params;
  const senderName =
    clientUser.fullName?.trim() || clientUser.email.split("@")[0] || "Client";
  const msg: CaseClientMessage = {
    id: crypto.randomUUID(),
    sender: "client",
    senderName,
    body: body.trim(),
    attachmentTitle: null,
    readStatus: "Delivered",
    createdAt: new Date().toISOString(),
  };

  if (!isSupabaseConfigured()) {
    return mutateLocalDb((db) => {
      const owned = db.cases_showcase.find(
        (c) => c.id === caseId && c.client_user_id === clientUser.id
      );
      if (!owned) return null;

      const ws = db.case_workspaces.find((w) => w.case_id === caseId);
      if (ws) {
        ws.client_messages = ws.client_messages.map((m) =>
          m.sender === "lawyer" ? { ...m, readStatus: "Read" } : m
        );
        ws.client_messages.push(msg);
        ws.updated_at = msg.createdAt;
      } else {
        db.case_workspaces.push({
          case_id: caseId,
          lawyer_profile_id: owned.lawyer_profile_id ?? "",
          client_user_id: clientUser.id,
          vakalatnama_status: "Not Filed",
          scratchpad: "",
          ai_messages: [],
          client_messages: [msg],
          records: [],
          results: [],
          hearings: [],
          appointments: [],
          saved_outputs: [],
          created_at: msg.createdAt,
          updated_at: msg.createdAt,
        });
      }
      return msg;
    });
  }

  const adminClient = createSupabaseAdminClient();
  const { data: ownedCase } = await adminClient
    .from("cases_showcase")
    .select("id, lawyer_profile_id")
    .eq("id", caseId)
    .eq("client_user_id", clientUser.id)
    .maybeSingle();

  if (!ownedCase) return null;

  const { data: existingWs } = await adminClient
    .from("case_workspaces")
    .select("client_messages")
    .eq("case_id", caseId)
    .maybeSingle();

  const existingMsgs = (existingWs?.client_messages ?? []) as CaseClientMessage[];
  const nextMsgs = [
    ...existingMsgs.map((m) =>
      m.sender === "lawyer" ? { ...m, readStatus: "Read" as const } : m
    ),
    msg,
  ];

  await adminClient
    .from("case_workspaces")
    .update({ client_messages: nextMsgs })
    .eq("case_id", caseId);

  return msg;
}

export async function readClientCaseDocumentBinary(
  clientUserId: string,
  caseId: string,
  docId: string
): Promise<{ doc: CaseDocumentRecord; buffer: Buffer } | null> {
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    const ownedCase = db.cases_showcase.find(
      (c) => c.id === caseId && c.client_user_id === clientUserId
    );
    if (!ownedCase) return null;
    const doc = db.case_documents.find((d) => d.id === docId && d.case_id === caseId);
    if (!doc) return null;
    if (!doc.storage_path) {
      return { doc, buffer: Buffer.from(doc.content_text || doc.title, "utf8") };
    }
    const buffer = await readVaultFile(doc.storage_path);
    return { doc, buffer };
  }

  const adminClient = createSupabaseAdminClient();
  const { data: ownedCase } = await adminClient
    .from("cases_showcase")
    .select("id")
    .eq("id", caseId)
    .eq("client_user_id", clientUserId)
    .maybeSingle();

  if (!ownedCase) return null;

  const { data: docRow } = await adminClient
    .from("case_documents")
    .select("*")
    .eq("id", docId)
    .eq("case_id", caseId)
    .maybeSingle();

  if (!docRow) return null;
  const doc = docRow as CaseDocumentRecord;

  if (!doc.storage_path) {
    return { doc, buffer: Buffer.from(doc.content_text || doc.title, "utf8") };
  }

  const bucket = doc.storage_bucket || getServiceSupabaseEnv().storageBucket;
  const dl = await adminClient.storage.from(bucket).download(doc.storage_path);
  if (dl.error || !dl.data) {
    return { doc, buffer: Buffer.from(doc.content_text || doc.title, "utf8") };
  }
  return { doc, buffer: Buffer.from(await dl.data.arrayBuffer()) };
}

export async function listClientAiConversations(
  clientUserId: string
): Promise<ClientAiConversationRecord[]> {
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    return db.client_ai_conversations
      .filter((c) => c.client_user_id === clientUserId)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient
    .from("client_ai_conversations")
    .select("*")
    .eq("client_user_id", clientUserId)
    .order("updated_at", { ascending: false });

  return (data ?? []) as ClientAiConversationRecord[];
}

export async function getClientAiConversation(
  clientUserId: string,
  conversationId: string
): Promise<ClientAiConversationRecord | null> {
  if (!isSupabaseConfigured()) {
    const db = await readLocalDb();
    return (
      db.client_ai_conversations.find(
        (c) => c.id === conversationId && c.client_user_id === clientUserId
      ) ?? null
    );
  }

  const adminClient = createSupabaseAdminClient();
  const { data } = await adminClient
    .from("client_ai_conversations")
    .select("*")
    .eq("id", conversationId)
    .eq("client_user_id", clientUserId)
    .maybeSingle();

  return (data as ClientAiConversationRecord | null) ?? null;
}

function buildClientPlainLanguageAnswer(params: {
  question: string;
  caseRecord: ClientCaseRecord | null;
  docRecord: ClientCaseDocumentSummary | null;
}): string {
  const { question, caseRecord, docRecord } = params;
  const lower = question.toLowerCase();

  if (docRecord) {
    return [
      `Based on your uploaded document "${docRecord.title}":`,
      "",
      docRecord.contentText.slice(0, 600),
      "",
      "Key points to review with your lawyer:",
      "• Verify all dates, names, and monetary figures listed in the file.",
      "• Keep the original signed copy ready if you have an upcoming consultation or court hearing.",
    ].join("\n");
  }

  if (caseRecord) {
    if (lower.includes("document") || lower.includes("prepare")) {
      return [
        `For your ${caseRecord.category} matter (${caseRecord.caseRef}):`,
        "• Primary written agreement, receipt, FIR/notice, or payment proof (you currently have " +
          `${caseRecord.documents.length} uploaded file(s)).`,
        "• Written timeline of key dates, emails, and messages exchanged with the other party.",
        "• Government ID proof for Vakalatnama or petition verification.",
      ].join("\n");
    }

    if (lower.includes("ask my lawyer") || lower.includes("questions")) {
      return [
        `Helpful questions for ${caseRecord.assignedLawyer?.fullName || "your lawyer"} regarding ${caseRecord.caseRef}:`,
        `1. What is the immediate priority for my ${caseRecord.category} matter?`,
        "2. Are any deadlines, limitation dates, or reply notices coming up?",
        "3. Which additional documents should I upload before we file?",
      ].join("\n");
    }

    return [
      `Overview of your case "${caseRecord.title}" (${caseRecord.caseRef}):`,
      `• Category: ${caseRecord.category} · Status: ${caseRecord.status.replace("_", " ")}`,
      `• Summary: ${caseRecord.description}`,
      caseRecord.assignedLawyer
        ? `• Assigned Advocate: ${caseRecord.assignedLawyer.fullName}`
        : "• Assigned Advocate: Queued for verified counsel review",
      "",
      "Next Step: Message your advocate directly from the 'My Cases' tab whenever you upload new files.",
    ].join("\n");
  }

  if (lower.includes("document")) {
    return [
      "Generally helpful documents to keep ready before consulting your lawyer:",
      "• Any written contract, lease, invoice, or notice.",
      "• Bank transfer proofs, receipts, or official correspondence.",
      "• A short date-by-date summary of events.",
    ].join("\n");
  }

  return [
    "Here is a plain-language guide:",
    "1. Start a case under '+ New Case' so our intake detects the legal area and matches you with a verified advocate.",
    "2. Upload relevant PDFs, notices, or images in the Resources panel.",
    "3. Select a specific case on the left panel of Ask AI if you want answers tailored directly to your own files.",
  ].join("\n");
}

async function maybeAskGeminiForClient(params: {
  question: string;
  caseRecord: ClientCaseRecord | null;
  docRecord: ClientCaseDocumentSummary | null;
  history: ClientAiMessage[];
}): Promise<string | null> {
  if (process.env.VITEST === "true" || !isGeminiConfigured()) {
    return null;
  }

  try {
    const contextParts: string[] = [];
    if (params.caseRecord) {
      const qaText = params.caseRecord.answers
        .map((qa, i) => `Q${i + 1}: ${qa.question} -> ${qa.answer}`)
        .join("\n");
      contextParts.push(
        `CASE (${params.caseRecord.caseRef}): ${params.caseRecord.title} (${params.caseRecord.category})\n` +
          `Description: ${params.caseRecord.description}` +
          (qaText ? `\nIntake Q&A:\n${qaText}` : "")
      );
    }
    if (params.docRecord) {
      contextParts.push(
        `UPLOADED DOCUMENT (${params.docRecord.title}):\n${params.docRecord.contentText.slice(0, 4000)}`
      );
    }

    const historyText = params.history
      .slice(-10)
      .map((m) => `${m.role === "user" ? "Client" : "Assistant"}: ${m.content}`)
      .join("\n\n");

    const prompt = `You are LexVerify Client Assistant, helping clients in India understand their legal matter cleanly.

RULES:
1. Explain concepts in crisp, simple language without jargon or walls of text.
2. Prioritize Indian law when relevant.
3. You provide informational help, NOT formal legal advice—advise confirming decisions with their assigned lawyer.
4. Rely ONLY on supplied facts/documents when referring to the client's case.

${contextParts.length > 0 ? `=== CASE CONTEXT ===\n${contextParts.join("\n\n")}\n\n` : ""}=== PREVIOUS MESSAGES ===
${historyText || "None"}

=== CLIENT QUESTION ===
${params.question}`;

    return await generateGeminiText(prompt, 25000);
  } catch {
    return null;
  }
}

export async function runClientAskAi(params: {
  clientUser: AuthenticatedClientUser;
  conversationId?: string;
  message: string;
  caseId?: string;
  documentId?: string;
}): Promise<{ conversationId: string; answer: string; conversation: ClientAiConversationRecord }> {
  const userCases = await getClientUserCases(params.clientUser.id);
  const caseRecord = params.caseId
    ? userCases.find((c) => c.id === params.caseId) ?? null
    : null;
  const docRecord =
    caseRecord && params.documentId
      ? caseRecord.documents.find((d) => d.id === params.documentId) ?? null
      : null;

  const existingConv = params.conversationId
    ? await getClientAiConversation(params.clientUser.id, params.conversationId)
    : null;

  const answer =
    (await maybeAskGeminiForClient({
      question: params.message,
      caseRecord,
      docRecord,
      history: existingConv?.messages ?? [],
    })) ??
    buildClientPlainLanguageAnswer({
      question: params.message,
      caseRecord,
      docRecord,
    });

  const now = Date.now();
  const userMsg: ClientAiMessage = {
    id: crypto.randomUUID(),
    role: "user",
    content: params.message.trim(),
    createdAt: new Date(now).toISOString(),
  };
  const aiMsg: ClientAiMessage = {
    id: crypto.randomUUID(),
    role: "assistant",
    content: answer,
    createdAt: new Date(now + 10).toISOString(),
  };

  if (!isSupabaseConfigured()) {
    const updatedConv = await mutateLocalDb((db) => {
      let conv = params.conversationId
        ? db.client_ai_conversations.find(
            (c) =>
              c.id === params.conversationId &&
              c.client_user_id === params.clientUser.id
          )
        : undefined;

      if (!conv) {
        const title =
          params.message.trim().length > 46
            ? `${params.message.trim().slice(0, 46)}...`
            : params.message.trim();
        conv = {
          id: crypto.randomUUID(),
          client_user_id: params.clientUser.id,
          case_id: caseRecord?.id ?? null,
          title,
          messages: [userMsg, aiMsg],
          created_at: userMsg.createdAt,
          updated_at: aiMsg.createdAt,
        };
        db.client_ai_conversations.push(conv);
      } else {
        conv.case_id = caseRecord?.id ?? conv.case_id;
        conv.messages.push(userMsg, aiMsg);
        conv.updated_at = aiMsg.createdAt;
      }
      return { ...conv };
    });

    return {
      conversationId: updatedConv.id,
      answer,
      conversation: updatedConv,
    };
  }

  const adminClient = createSupabaseAdminClient();
  if (params.conversationId) {
    const existing = await getClientAiConversation(
      params.clientUser.id,
      params.conversationId
    );
    if (existing) {
      const nextMsgs = [...existing.messages, userMsg, aiMsg];
      const { data } = await adminClient
        .from("client_ai_conversations")
        .update({
          case_id: caseRecord?.id ?? existing.case_id,
          messages: nextMsgs,
        })
        .eq("id", existing.id)
        .eq("client_user_id", params.clientUser.id)
        .select("*")
        .single();
      const row = data as ClientAiConversationRecord;
      return { conversationId: row.id, answer, conversation: row };
    }
  }

  const title =
    params.message.trim().length > 46
      ? `${params.message.trim().slice(0, 46)}...`
      : params.message.trim();

  const { data, error } = await adminClient
    .from("client_ai_conversations")
    .insert({
      client_user_id: params.clientUser.id,
      case_id: caseRecord?.id ?? null,
      title,
      messages: [userMsg, aiMsg],
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message ?? "Failed to save AI conversation.");
  }
  const row = data as ClientAiConversationRecord;
  return { conversationId: row.id, answer, conversation: row };
}
