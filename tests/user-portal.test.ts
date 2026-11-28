import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { AuthenticatedClientUser } from "@/lib/auth/user-session";
import { getLawyerShowcaseCases } from "@/lib/cases/showcase";
import {
  applyWorkspaceMutation,
  generateUnifiedTalkSummary,
  getCaseWorkspaceBundle,
} from "@/lib/cases/workspace";
import { makeDefaultProfile, mutateLocalDb } from "@/lib/local-store/db";
import { validateUploadedCaseAttachment } from "@/lib/security/file-validation";
import {
  addClientCaseDocument,
  createClientUserCase,
  deleteClientMessageForUser,
  getClientCaseById,
  getClientUserCases,
  listClientAiConversations,
  listVerifiedLawyersForUser,
  respondToClientAppointment,
  runClientAskAi,
  sendClientMessageToLawyer,
} from "@/lib/user/portal";

describe("User Portal Per-Account Isolation, Live Lawyer Sync & Ask AI", () => {
  const prevSupaUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevLocalDir = process.env.LOCAL_DATA_DIR;
  let tmpDataDir = "";

  beforeAll(() => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    tmpDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "lexverify-user-"));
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

  it("isolates created cases/uploads per Google user and connects live to verified counsel", async () => {
    const userA: AuthenticatedClientUser = {
      id: crypto.randomUUID(),
      email: "user.alpha@gmail.com",
      fullName: "Riya Verma",
      avatarUrl: null,
      provider: "google",
    };
    const userB: AuthenticatedClientUser = {
      id: crypto.randomUUID(),
      email: "user.beta@gmail.com",
      fullName: "Karan Mehta",
      avatarUrl: null,
      provider: "google",
    };

    // Seed one active verified lawyer
    const lawyerUserId = crypto.randomUUID();
    const profile = makeDefaultProfile({
      userId: lawyerUserId,
      stateBarCouncil: "Bar Council of Delhi",
      barEnrollmentNumber: `D/${Math.floor(1000 + Math.random() * 8999)}/2021`,
      copNumber: `COP/DL/${Math.floor(10000 + Math.random() * 89999)}`,
      yearOfEnrollment: 2021,
    });
    profile.verification_status = "active";

    await mutateLocalDb((db) => {
      db.users.push({
        id: lawyerUserId,
        full_name: "Adv. Vikram Sen",
        email: `vikram.${lawyerUserId.slice(0, 6)}@chambers.in`,
        mobile_number: "+919811112222",
        role: "lawyer",
        email_verified: true,
        mobile_verified: true,
        created_at: new Date().toISOString(),
        password_hash: "scrypt:00:00",
      });
      db.lawyer_profiles.push(profile);
    });

    const activeLawyers = await listVerifiedLawyersForUser();
    expect(activeLawyers.some((l) => l.id === profile.id)).toBe(true);

    // User A submits case + uploads a TXT notice file
    const noticeFile = new File(
      ["Landlord retained Rs 1,80,000 security deposit after flat handover on Oct 12."],
      "Notice_To_Landlord.txt",
      { type: "text/plain" }
    );
    const validatedAttachment = await validateUploadedCaseAttachment(noticeFile);

    const created = await createClientUserCase({
      clientUser: userA,
      input: {
        title: "Security Deposit Recovery Dispute",
        description:
          "Landlord is withholding security deposit of INR 1.80L despite signed possession receipt.",
        category: "Real Estate",
        selectedLawyerProfileId: profile.id,
        answers: [
          { question: "When did the lease end?", answer: "October 12, 2026" },
        ],
      },
      attachments: [validatedAttachment],
    });

    // User A sees their case & uploaded file; User B sees 0 cases
    const casesForA = await getClientUserCases(userA.id);
    const casesForB = await getClientUserCases(userB.id);
    expect(casesForA.length).toBe(1);
    expect(casesForA[0].documents.some((d) => d.title === "Notice_To_Landlord.txt")).toBe(true);
    expect(casesForB.length).toBe(0);

    // Lawyer sees User A's submitted case in Case Ledger & 3-Pane Workspace
    const lawyerCases = await getLawyerShowcaseCases(profile.id);
    expect(lawyerCases.some((c) => c.id === created.id && c.status === "new_inquiry")).toBe(
      true
    );

    const lawyerBundle = await getCaseWorkspaceBundle(profile.id, created.id);
    expect(lawyerBundle).not.toBeNull();
    expect(
      lawyerBundle?.documents.some((d) => d.title === "Notice_To_Landlord.txt")
    ).toBe(true);

    // 2-way messaging & appointment sync
    await applyWorkspaceMutation(profile.id, created.id, "Adv. Vikram Sen", {
      action: "send_client_message",
      body: "Received your Notice_To_Landlord.txt. We will issue a legal demand notice.",
    });
    await applyWorkspaceMutation(profile.id, created.id, "Adv. Vikram Sen", {
      action: "add_appointment",
      title: "Deposit Recovery Call",
      date: "2026-12-06",
      timeSlot: "04:00 PM – 04:30 PM",
      mode: "Video Consultation",
      notes: "Keep bank RTGS receipts handy",
    });

    // Lawyer saves private scratchpad, public hearing, public order & responds
    await applyWorkspaceMutation(profile.id, created.id, "Adv. Vikram Sen", {
      action: "save_records_meta",
      vakalatnamaStatus: "Executed by Client",
      scratchpad: "SECRET_COUNSEL_ONLY_NOTES_XYZ",
    });
    await applyWorkspaceMutation(profile.id, created.id, "Adv. Vikram Sen", {
      action: "add_hearing",
      date: "2026-12-18",
      time: "11:00 AM",
      courtRoom: "Court No. 14",
      bench: "Hon'ble Justice R.K. Verma",
      stage: "Notice Stage",
      actionItem: "Carry lease copy",
    });
    await applyWorkspaceMutation(profile.id, created.id, "Adv. Vikram Sen", {
      action: "add_result",
      orderTitle: "Notice Issued to Landlord",
      courtName: "District Consumer Commission",
      bench: "Bench II",
      orderDate: "2026-11-29",
      outcome: "Notice Issued",
      summary: "Notice returnable in 3 weeks.",
      operativeOrder: "Issue formal notice to Opposite Party.",
    });

    const sentMsg = await sendClientMessageToLawyer({
      clientUser: userA,
      caseId: created.id,
      body: "Thank you, confirmed for 4 PM.",
    });
    expect(sentMsg).not.toBeNull();

    // Verify private scratchpad never leaks to client APIs
    const liveCaseForA = await getClientCaseById(userA.id, created.id);
    expect(liveCaseForA).not.toBeNull();
    expect(JSON.stringify(liveCaseForA)).not.toContain("SECRET_COUNSEL_ONLY_NOTES_XYZ");
    expect(liveCaseForA?.hearings.length).toBe(1);
    expect(liveCaseForA?.results[0]?.orderTitle).toBe("Notice Issued to Landlord");

    // Client confirms appointment & uploads additional document anytime
    const appts = await respondToClientAppointment({
      clientUserId: userA.id,
      caseId: created.id,
      appointmentId: created.appointments[0]?.id ?? liveCaseForA!.appointments[0].id,
      status: "Confirmed",
    });
    expect(appts?.[0]?.status).toBe("Confirmed");

    const extraFile = new File(
      ["RTGS receipt Rs 1,80,000 paid on 01 Jan 2025."],
      "RTGS_Receipt.txt",
      { type: "text/plain" }
    );
    const extraValidated = await validateUploadedCaseAttachment(extraFile);
    await addClientCaseDocument({
      clientUser: userA,
      caseId: created.id,
      validated: extraValidated,
    });

    const updatedLawyerBundle = await getCaseWorkspaceBundle(profile.id, created.id);
    expect(
      updatedLawyerBundle?.documents.some((d) => d.title === "RTGS_Receipt.txt")
    ).toBe(true);
    expect(updatedLawyerBundle?.workspace.ai_analysis).toBeTruthy();

    // Soft-delete message for everyone
    if (sentMsg) {
      const remaining = await deleteClientMessageForUser({
        clientUserId: userA.id,
        caseId: created.id,
        messageId: sentMsg.id,
        mode: "for_everyone",
      });
      expect(remaining?.some((m) => m.id === sentMsg.id && m.deletedForEveryone)).toBe(true);
    }

    const refreshedForA = await getClientUserCases(userA.id);
    expect(refreshedForA[0].appointments[0]?.title).toBe("Deposit Recovery Call");

    // Ask AI isolation per user
    const aiRes = await runClientAskAi({
      clientUser: userA,
      message: "What documents should I prepare?",
      caseId: created.id,
    });
    expect(aiRes.answer).toContain(created.caseRef);
    expect(aiRes.answer).not.toContain("SECRET_COUNSEL_ONLY_NOTES_XYZ");

    expect((await listClientAiConversations(userA.id)).length).toBe(1);
    expect((await listClientAiConversations(userB.id)).length).toBe(0);

    // Unified Talk Summary aggregates Direct Client Chat + Client Ask AI + Counsel AI Chat + Client Docs
    const talkSummary = await generateUnifiedTalkSummary({
      lawyerProfileId: profile.id,
      caseId: created.id,
      regenerate: true,
    });
    expect(talkSummary).not.toBeNull();
    expect(talkSummary?.summary).toContain(created.caseRef);
    expect(talkSummary?.summary).toContain("RTGS_Receipt.txt");
    expect(talkSummary?.summary).toContain("Received your Notice_To_Landlord.txt");
    expect(talkSummary?.summary).toContain("What documents should I prepare?");
    expect(talkSummary?.summary).not.toContain("confirmed for 4 PM");

    // Verify Intake-Queue case (unassigned initially even with >1 lawyer) syncs ALL uploaded user files when claimed
    const lawyer2Id = crypto.randomUUID();
    const profile2 = makeDefaultProfile({
      userId: lawyer2Id,
      stateBarCouncil: "Bar Council of Maharashtra & Goa",
      barEnrollmentNumber: `MH/${Math.floor(1000 + Math.random() * 8999)}/2020`,
      copNumber: `COP/MH/${Math.floor(10000 + Math.random() * 89999)}`,
      yearOfEnrollment: 2020,
    });
    profile2.verification_status = "active";
    await mutateLocalDb((db) => {
      db.users.push({
        id: lawyer2Id,
        full_name: "Adv. Meera Iyer",
        email: `meera.${lawyer2Id.slice(0, 6)}@chambers.in`,
        mobile_number: "+919822223333",
        role: "lawyer",
        email_verified: true,
        mobile_verified: true,
        created_at: new Date().toISOString(),
        password_hash: "scrypt:00:00",
      });
      db.lawyer_profiles.push(profile2);
    });

    const queueAttachment = await validateUploadedCaseAttachment(
      new File(["Signed cheque bounce memo and bank slip."], "Cheque_Return_Memo.txt", {
        type: "text/plain",
      })
    );
    const queuedCase = await createClientUserCase({
      clientUser: userB,
      input: {
        title: "Cheque Dishonour Section 138 Filing",
        description: "Cheque of INR 4.5L returned with Insufficient Funds endorsement.",
        category: "Civil Litigation",
        selectedLawyerProfileId: null,
        answers: [],
      },
      attachments: [queueAttachment],
    });
    // Simulate User B uploading a second file before lawyer claims ledger
    const queueExtra = await validateUploadedCaseAttachment(
      new File(["Demand notice postal tracking proof."], "Postal_Tracking.txt", {
        type: "text/plain",
      })
    );
    await addClientCaseDocument({
      clientUser: userB,
      caseId: queuedCase.id,
      validated: queueExtra,
    });

    const claimedLedger = await getLawyerShowcaseCases(profile2.id);
    expect(claimedLedger.some((c) => c.id === queuedCase.id)).toBe(true);
    const claimedBundle = await getCaseWorkspaceBundle(profile2.id, queuedCase.id);
    expect(
      claimedBundle?.documents.some((d) => d.title === "Cheque_Return_Memo.txt")
    ).toBe(true);
    expect(
      claimedBundle?.documents.some((d) => d.title === "Postal_Tracking.txt")
    ).toBe(true);
  });
});
