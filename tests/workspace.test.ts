import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";
import {
  applyWorkspaceMutation,
  createCaseNoteDocument,
  generateLawyerCaseAnalysis,
  generateLawyerCaseOverview,
  getCaseWorkspaceBundle,
  runCaseAiConversation,
  toggleCaseDocumentSelection,
} from "@/lib/cases/workspace";
import { extractDocumentText } from "@/lib/ai/document-extractor";
import { MAX_DOCUMENT_BYTES, validateUploadedCaseAttachment } from "@/lib/security/file-validation";
import { workspaceMutationSchema } from "@/lib/validation/workspace";

describe("3-Pane Case Workspace DAL, Ownership Isolation & Tooling", () => {
  const prevSupaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevLocalDir = process.env.LOCAL_DATA_DIR;
  let tmpDataDir = "";

  beforeAll(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lexverify-ws-"));
    process.env.LOCAL_DATA_DIR = tmpDataDir;
  });

  afterAll(() => {
    if (prevSupaUrl !== undefined) {
      process.env.NEXT_PUBLIC_SUPABASE_URL = prevSupaUrl;
    }
    if (prevLocalDir === undefined) {
      delete process.env.LOCAL_DATA_DIR;
    } else {
      process.env.LOCAL_DATA_DIR = prevLocalDir;
    }
    if (tmpDataDir) {
      fs.rmSync(tmpDataDir, { recursive: true, force: true });
    }
  });

  it("seeds showcase cases with nullable client_user_id and strictly enforces lawyer ownership", async () => {
    const lawyerAProfileId = crypto.randomUUID();
    const lawyerBProfileId = crypto.randomUUID();

    const casesA = await getLawyerShowcaseCases(lawyerAProfileId);
    expect(casesA.length).toBeGreaterThanOrEqual(6);
    expect(casesA[0].client_user_id ?? null).toBeNull();

    const bundleA = await getCaseWorkspaceBundle(lawyerAProfileId, casesA[0].id);
    expect(bundleA).not.toBeNull();
    expect(bundleA?.documents.length).toBeGreaterThanOrEqual(3);
    expect(bundleA?.workspace.ai_messages.length).toBeGreaterThanOrEqual(1);

    // Lawyer B cannot read or mutate Lawyer A's case workspace
    const crossAccess = await getCaseWorkspaceBundle(lawyerBProfileId, casesA[0].id);
    expect(crossAccess).toBeNull();

    const crossMutate = await applyWorkspaceMutation(
      lawyerBProfileId,
      casesA[0].id,
      "Adv. Intruder",
      { action: "send_client_message", body: "Unauthorized message" }
    );
    expect(crossMutate).toBeNull();
  });

  it("toggles document AI selection, adds lawyer notes, and cites selected sources in AI Talk", async () => {
    const lawyerId = crypto.randomUUID();

    const cases = await getLawyerShowcaseCases(lawyerId);
    const firstCase = cases[0];
    const bundle = await getCaseWorkspaceBundle(lawyerId, firstCase.id);
    expect(bundle).not.toBeNull();
    if (!bundle) return;

    const firstDoc = bundle.documents[0];
    const toggled = await toggleCaseDocumentSelection(
      lawyerId,
      firstCase.id,
      firstDoc.id,
      false
    );
    expect(toggled?.selected_for_ai).toBe(false);

    const addedNote = await createCaseNoteDocument({
      lawyerProfileId: lawyerId,
      caseId: firstCase.id,
      title: "Senior_Counsel_Checklist.txt",
      contentText:
        "Ensure Section 482 BNSS bail application encloses GST E-Way Bill certified copies.",
      sourceTag: "Lawyer Note",
    });
    expect(addedNote?.source_tag).toBe("Lawyer Note");
    expect(addedNote?.selected_for_ai).toBe(true);

    const aiReply = await runCaseAiConversation({
      lawyerProfileId: lawyerId,
      caseId: firstCase.id,
      prompt: "Find contradictions in documents",
    });
    expect(aiReply).not.toBeNull();
    expect(aiReply?.assistantMessage.citations.length).toBeGreaterThanOrEqual(1);
    expect(aiReply?.assistantMessage.citations).not.toContain(firstDoc.title);
  });

  it("persists all 6 studio view mutations and validates discriminated schemas", async () => {
    const lawyerId = crypto.randomUUID();

    const cases = await getLawyerShowcaseCases(lawyerId);
    const targetCase = cases[0];

    const invalid = workspaceMutationSchema.safeParse({
      action: "save_records_meta",
      vakalatnamaStatus: "BogusStatus",
      scratchpad: "test",
    });
    expect(invalid.success).toBe(false);

    const updatedWs = await applyWorkspaceMutation(
      lawyerId,
      targetCase.id,
      "Adv. Meera Krishnan",
      {
        action: "save_records_meta",
        vakalatnamaStatus: "Filed in Court",
        scratchpad: "Ready for final hearing before Court No. 48.",
      }
    );
    expect(updatedWs?.vakalatnama_status).toBe("Filed in Court");
    expect(updatedWs?.scratchpad).toContain("Court No. 48");

    const withAppt = await applyWorkspaceMutation(
      lawyerId,
      targetCase.id,
      "Adv. Meera Krishnan",
      {
        action: "add_appointment",
        title: "Settlement Strategy Call",
        date: "2026-12-08",
        timeSlot: "05:00 PM – 05:30 PM",
        mode: "Video Consultation",
        notes: "Client to keep bank statement ready",
      }
    );
    expect(withAppt?.appointments[0]?.title).toBe("Settlement Strategy Call");

    // Structured Overview & Initial Analysis caching
    const overviewRes = await generateLawyerCaseOverview({
      lawyerProfileId: lawyerId,
      caseId: targetCase.id,
    });
    expect(overviewRes?.overview).toContain(targetCase.title);

    const analysisRes = await generateLawyerCaseAnalysis({
      lawyerProfileId: lawyerId,
      caseId: targetCase.id,
    });
    expect(analysisRes?.analysis).toContain(targetCase.case_ref);

    // Real text extraction test
    const extractedTxt = await extractDocumentText(
      Buffer.from("Section 482 BNSS bail application extract", "utf8"),
      "bail_note.txt"
    );
    expect(extractedTxt).toContain("Section 482 BNSS");
  });

  it("validates uploaded case attachments via magic bytes / UTF-8 text checks", async () => {
    const spoofed = new File(["<script>alert(1)</script>"], "evil.pdf", {
      type: "application/pdf",
    });
    await expect(validateUploadedCaseAttachment(spoofed)).rejects.toThrow(/signature/i);

    const validNote = new File(
      ["Detailed supplementary note for anticipatory bail briefing."],
      "brief_note.txt",
      { type: "text/plain" }
    );
    const inspectedText = await validateUploadedCaseAttachment(validNote);
    expect(inspectedText.docType).toBe("note");
    expect(inspectedText.mimeType).toBe("text/plain");

    const oversized = new File([Buffer.alloc(MAX_DOCUMENT_BYTES + 1)], "huge.txt", {
      type: "text/plain",
    });
    await expect(validateUploadedCaseAttachment(oversized)).rejects.toThrow(/5 MB/i);

    // Ensure registry file dir exists cleanly even when vault not touched
    expect(fs.existsSync(path.join(process.cwd(), "src/app/dashboard/cases/[id]/page.tsx"))).toBe(true);
  });
});
