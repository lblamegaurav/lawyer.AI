import crypto from "node:crypto";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type {
  CaseAppointmentEntry,
  CaseClientMessage,
  CaseDocumentRecord,
  CaseHearingEntry,
  CaseRecordEntry,
  CaseResultEntry,
  CaseWorkspaceState,
  VakalatnamaStatus,
} from "@/lib/cases/types";

interface SeedTemplate {
  documents: Array<{
    title: string;
    doc_type: "pdf" | "image" | "note";
    mime_type: string;
    file_size_bytes: number;
    source_tag: "Client Upload" | "Lawyer Note";
    content_text: string;
  }>;
  vakalatnama_status: VakalatnamaStatus;
  scratchpad: string;
  client_messages: Array<{
    sender: "client" | "lawyer";
    body: string;
    attachmentTitle?: string | null;
    readStatus: "Read" | "Delivered";
    hoursAgo: number;
  }>;
  records: Omit<CaseRecordEntry, "id">[];
  results: Omit<CaseResultEntry, "id">[];
  hearings: Omit<CaseHearingEntry, "id">[];
  appointments: Omit<CaseAppointmentEntry, "id">[];
  initialOutput: { title: string; content: string };
}

const TEMPLATES_BY_REF: Record<string, SeedTemplate> = {
  "LEX-2026-0418": {
    documents: [
      {
        title: "FIR_Copy.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 412800,
        source_tag: "Client Upload",
        content_text:
          "FIRST INFORMATION REPORT (u/s 173 BNSS / 154 CrPC)\n" +
          "Police Station: Sector 20, Noida, Gautam Buddha Nagar, UP · Crime No. 0418/2026\n" +
          "Sections Invoked: Sections 420, 406 IPC (corresponding Sections 318(4), 316(2) BNS)\n" +
          "Complainant: Meridian Industrial Distributors (P) Ltd.\n" +
          "Accused: Rohan Malhotra (Director, Apex Precision Systems)\n\n" +
          "Summary of Allegations:\n" +
          "Complainant alleges that purchase order PO-2025-881 dated 14 Mar 2025 for CNC tooling assemblies carried an advance payment of INR 18,40,000 paid via RTGS on 18 Mar 2025. Complainant asserts zero deliveries were made and accuses Rohan Malhotra of dishonest misappropriation. FIR states there was 'no written dispute resolution agreement' between the parties and places date of final refusal as 02 Nov 2026.",
      },
      {
        title: "Client_Statement.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 285120,
        source_tag: "Client Upload",
        content_text:
          "SWORN STATEMENT & CHRONOLOGY SUBMITTED BY ROHAN MALHOTRA\n" +
          "Dated: 27 Nov 2026 · Place: Noida, UP\n\n" +
          "1. Our company Apex Precision Systems supplied 60% of the CNC tooling lot (12 of 20 units) under E-Way Bill Nos. UP-77219 and UP-77240 on 19 Apr 2025 and 04 May 2025, acknowledged by Complainant's store supervisor.\n" +
          "2. The remaining 8 units were withheld solely because Complainant withheld the contractual second tranche of INR 12,00,000 due within 15 days of partial delivery.\n" +
          "3. Master Vendor Supply Agreement dated 02 Feb 2025 Clause 14.2 expressly mandates DIAC Arbitration in New Delhi for any quality or delivery dispute.\n" +
          "4. We have zero prior criminal antecedents and received an email notice invoking arbitration on 29 Oct 2026 — contradicting the FIR claim that no dispute clause exists and zero delivery occurred.",
      },
      {
        title: "Vendor_Agreement_Clause14.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 194500,
        source_tag: "Client Upload",
        content_text:
          "MASTER VENDOR SUPPLY AGREEMENT (EXCERPT — CLAUSES 6 & 14)\n" +
          "Executed: 02 February 2025 between Meridian Industrial Distributors and Apex Precision Systems.\n" +
          "Clause 6.2 (Milestone Payment): Balance 40% tranche payable within 15 calendar days of Lot-1 delivery challan acknowledgment.\n" +
          "Clause 14.2 (Arbitration): All disputes touching upon performance, set-off, or non-delivery shall be referred to a Sole Arbitrator seated at New Delhi under the Arbitration & Conciliation Act, 1996.",
      },
      {
        title: "Anticipatory_Bail_Grounds_Note",
        doc_type: "note",
        mime_type: "text/plain",
        file_size_bytes: 1420,
        source_tag: "Lawyer Note",
        content_text:
          "PRELIMINARY COUNSEL ASSESSMENT:\n" +
          "- Strong precedent under Lalit Chaturvedi v. State of UP (2024 SCC OnLine SC 171): purely civil/commercial breach cannot be given criminal colour u/s 406/420 IPC.\n" +
          "- Contrast between FIR allegation ('zero delivery, no arbitration agreement') and E-Way Bills + Clause 14.2 is decisive for ad-interim protection u/s 482 BNSS & quashing u/s 528 BNSS.\n" +
          "- Verify Section 35(3) BNSS notice compliance with IO before mentioning before Allahabad HC.",
      },
    ],
    vakalatnama_status: "Executed by Client",
    scratchpad:
      "Confirm certified copy of E-Way Bills UP-77219 & UP-77240 before drafting Cr. Misc. Writ Petition / ABA. Coordinate local Senior Counsel briefing for mentions at Allahabad High Court.",
    client_messages: [
      {
        sender: "client",
        body: "Advocate, I have uploaded FIR_Copy.pdf and my signed statement with the Vendor Agreement. The IO called twice today asking me to visit Sector 20 PS by Monday.",
        attachmentTitle: "FIR_Copy.pdf",
        readStatus: "Read",
        hoursAgo: 6,
      },
      {
        sender: "lawyer",
        body: "Reviewed both files. Because the FIR rests on a commercial contract carrying Clause 14.2 Arbitration and documented Lot-1 deliveries, do not make any informal statement before we file for ad-interim protection. Moving Anticipatory Bail alongside Section 528 BNSS quashing notes.",
        readStatus: "Read",
        hoursAgo: 4,
      },
      {
        sender: "client",
        body: "Understood, thank you. Can we have a brief call tomorrow morning to finalize the affidavit?",
        readStatus: "Delivered",
        hoursAgo: 1,
      },
    ],
    records: [
      {
        category: "Evidence Log",
        title: "E-Way Bills UP-77219 & UP-77240 + Store Receipt Challans",
        filingDate: "2026-11-28",
        referenceNo: "ANNEX-A1",
        notes: "Confirms Lot-1 dispatch of 12 CNC units on 19 Apr 2025 & 04 May 2025.",
      },
      {
        category: "Filed Petition",
        title: "Draft Criminal Misc. Anticipatory Bail Application u/s 482 BNSS",
        filingDate: "2026-11-28",
        referenceNo: "ABA-DRAFT-2026",
        notes: "Ready for notarization and urgent filing with High Court Registry.",
      },
      {
        category: "Statutory Notice",
        title: "Arbitration Invocation Notice u/s 21 A&C Act (dated 29 Oct 2026)",
        filingDate: "2026-10-29",
        referenceNo: "ARB-2026-114",
        notes: "Served via registered speed post & email prior to FIR registration.",
      },
    ],
    results: [
      {
        orderTitle: "Notice Acceptance & Caveat Search Report — High Court Registry",
        courtName: "High Court of Judicature at Allahabad",
        bench: "Criminal Misc. Filing Counter",
        orderDate: "2026-11-28",
        outcome: "Notice Issued",
        summary: "Zero caveat filed by Complainant as of 28 Nov 2026 16:00 hrs; notice served on AGA office.",
        operativeOrder:
          "REGISTRY ENDORSEMENT: Advance copy served upon Office of Government Advocate (UP). Urgent listing application tagged for fresh Criminal Misc. Bail/Quashing Board.",
      },
    ],
    hearings: [
      {
        date: "2026-12-03",
        time: "10:30 AM",
        courtRoom: "Court No. 48",
        bench: "Hon'ble Justice S.K. Tiwari",
        stage: "Fresh Admission & Ad-Interim Stay / Protection",
        actionItem: "Carry original Master Vendor Agreement Clause 14.2 & GST E-Way bill printouts u/s 63 BSA",
        actionDone: false,
        status: "Upcoming",
      },
      {
        date: "2026-11-28",
        time: "02:15 PM",
        courtRoom: "Chamber Verification",
        bench: "Pre-Filing Mentioning",
        stage: "Document & Section 35(3) BNSS Verification",
        actionItem: "Obtain stamped copy of Sector 20 PS Case Diary extract notice",
        actionDone: true,
        status: "Completed",
      },
    ],
    appointments: [
      {
        title: "Affidavit Signing & Anticipatory Bail Briefing",
        date: "2026-11-30",
        timeSlot: "11:00 AM – 11:45 AM",
        mode: "In-Person Chambers",
        status: "Confirmed",
        notes: "Client to carry original Aadhaar + company board authorization.",
      },
    ],
    initialOutput: {
      title: "Case Brief: Criminal Breach vs Civil Arbitration Defense",
      content:
        "Commercial dispute (FIR 0418/2026) hinges on misrepresentation of zero delivery. Counter-evidence from Client_Statement.pdf and Vendor_Agreement_Clause14.pdf proves 60% delivery via E-Way Bills and binding Clause 14.2 arbitration prior to FIR.",
    },
  },
  "LEX-2026-0415": {
    documents: [
      {
        title: "Sale_Deed_2022.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 540200,
        source_tag: "Client Upload",
        content_text:
          "REGISTERED AGREEMENT FOR SALE & ALLOTMENT (2022)\n" +
          "Project: Aurelia Crest Residences, Sector 65, Gurugram\n" +
          "Allottee: Meenakshi Iyer · Promoter: Zenith Horizon Infra Pvt. Ltd.\n" +
          "Total Consideration Paid: INR 94,50,000 (100% milestone payments cleared by Feb 2023)\n" +
          "Clause 9.1 Committed Possession Date: 31 Dec 2024 with 6-month grace period ending 30 Jun 2025.\n" +
          "Clause 11.4 Interest Rate: Delay/refund interest fixed at SBI MCLR + 2% p.a. (approx. 10.75% p.a.).",
      },
      {
        title: "Client_Statement.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 218000,
        source_tag: "Client Upload",
        content_text:
          "CLIENT DECLARATION — MEENAKSHI IYER\n" +
          "1. RERA Authority passed Refund + Interest Order dated 18 Aug 2025 directing Promoter to refund INR 94.50L with 10.75% p.a. interest from dates of deposit.\n" +
          "2. Recovery Certificate RC-2025/884 was issued on 10 Oct 2025.\n" +
          "3. Promoter remitted INR 94,50,000 principal on 14 Mar 2026 claiming 'full and final satisfaction', but left INR 14,20,000 accrued interest unpaid.\n" +
          "4. Promoter's letter dated 20 Mar 2026 erroneously cites a 2023 force majeure extension that UP/HR RERA already rejected in the August 2025 order.",
      },
      {
        title: "RERA_Recovery_Certificate_2025.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 312400,
        source_tag: "Client Upload",
        content_text:
          "RECOVERY CERTIFICATE NO. RC-2025/884 u/s 40(1) RERA ACT, 2016\n" +
          "Issued to: District Collector / Tehsildar, Gurugram\n" +
          "Decretal Dues: Principal INR 94,50,000 + Statutory Interest at 10.75% p.a. until actual date of realization.\n" +
          "Direction: Recover balance arrears as arrears of land revenue.",
      },
      {
        title: "Execution_Computation_Sheet.txt",
        doc_type: "note",
        mime_type: "text/plain",
        file_size_bytes: 980,
        source_tag: "Lawyer Note",
        content_text:
          "INTEREST SHORTFALL LEDGER:\n" +
          "- Principal paid late on 14 Mar 2026.\n" +
          "- Interest computed up to 14 Mar 2026 minus TDS 194A = INR 14,20,410.\n" +
          "- Relief sought in Execution Appeal: Attachment of Promoter's Escrow Bank Account at HDFC Sector 44.",
      },
    ],
    vakalatnama_status: "Executed by Client",
    scratchpad:
      "File bank attachment schedule u/s 40(1) RERA read with Order XXI Rule 46 CPC; highlight Promoter's selective compliance and prior rejection of 2023 force majeure defense.",
    client_messages: [
      {
        sender: "client",
        body: "Hi Counsel, I uploaded Sale_Deed_2022.pdf, Client_Statement.pdf, and the 2025 Recovery Certificate. Builder keeps insisting principal refund settles everything.",
        attachmentTitle: "Sale_Deed_2022.pdf",
        readStatus: "Read",
        hoursAgo: 10,
      },
      {
        sender: "lawyer",
        body: "Received all three files. Under Section 40(1) RERA, part-payment of principal never extinguishes statutory decretal interest. We are preparing the bank-account attachment schedule before the Tribunal.",
        readStatus: "Read",
        hoursAgo: 7,
      },
    ],
    records: [
      {
        category: "Filed Petition",
        title: "RERA Execution Appeal No. EXEC/2026/319 (Interest Balance)",
        filingDate: "2026-11-27",
        referenceNo: "RERA-EXEC-319",
        notes: "Includes certified interest computation chart up to 14 Mar 2026.",
      },
      {
        category: "Evidence Log",
        title: "Promoter Settlement Letter dated 20 Mar 2026 & RTGS Receipt",
        filingDate: "2026-03-20",
        referenceNo: "ANNEX-R3",
        notes: "Shows INR 94.50L credit without any mutually signed waiver of interest.",
      },
    ],
    results: [
      {
        orderTitle: "Original Adjudicating Order — Principal + Interest Granted",
        courtName: "Real Estate Regulatory Authority (RERA)",
        bench: "Adjudicating Bench II",
        orderDate: "2025-08-18",
        outcome: "Relief Granted",
        summary: "Allowed refund of INR 94,50,000 along with 10.75% p.a. statutory interest.",
        operativeOrder:
          "IT IS HEREBY ORDERED that Respondent-Promoter refund INR 94,50,000 together with interest @ 10.75% p.a. within 45 days, failing which Recovery Certificate u/s 40(1) shall issue.",
      },
    ],
    hearings: [
      {
        date: "2026-12-09",
        time: "11:15 AM",
        courtRoom: "Tribunal Hall 2",
        bench: "Adjudicating Officer · Execution Bench",
        stage: "Show-Cause on Attachment of Escrow Account",
        actionItem: "Submit HDFC Sector 44 RERA Designated Account IFSC & balance sheet extract",
        actionDone: false,
        status: "Upcoming",
      },
    ],
    appointments: [
      {
        title: "Execution Computation Review & Video Pre-Hearing Prep",
        date: "2026-12-02",
        timeSlot: "04:00 PM – 04:30 PM",
        mode: "Video Consultation",
        status: "Proposed",
        notes: "Confirm updated bank statements for interest verification.",
      },
    ],
    initialOutput: {
      title: "Execution Brief: Unpaid ₹14.2L Statutory Interest",
      content:
        "Promoter remitted INR 94.50L principal but unilaterally refused INR 14.20L statutory interest awarded under Recovery Certificate RC-2025/884. Force majeure plea was already overruled on 18 Aug 2025.",
    },
  },
};

function buildGenericTemplate(item: CaseShowcaseRecord): SeedTemplate {
  return {
    documents: [
      {
        title: `${item.case_ref}_Primary_Pleading.pdf`,
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 348000,
        source_tag: "Client Upload",
        content_text:
          `CASE DOSSIER EXTRACT — ${item.case_ref}\n` +
          `Matter: ${item.title}\n` +
          `Client: ${item.client_name} (${item.client_city}) · Forum: ${item.court_level}\n\n` +
          `Factual Matrix:\n${item.summary}\n\nVerified Milestones:\n` +
          item.key_facts.map((f, i) => `${i + 1}. ${f}`).join("\n"),
      },
      {
        title: "Client_Statement.pdf",
        doc_type: "pdf",
        mime_type: "application/pdf",
        file_size_bytes: 215400,
        source_tag: "Client Upload",
        content_text:
          `CLIENT STATEMENT — ${item.client_name.toUpperCase()}\n` +
          `City: ${item.client_city} · Practice Area: ${item.practice_area}\n\n` +
          `Chronology & Instructions:\n` +
          item.key_facts.map((f, i) => `- Point ${i + 1}: ${f}`).join("\n") +
          `\n\nRequested Relief: Representation before ${item.court_level} with periodic status updates and hearing strategy.`,
      },
      {
        title: `Legal_Strategy_Note_${item.case_ref}.txt`,
        doc_type: "note",
        mime_type: "text/plain",
        file_size_bytes: 1120,
        source_tag: "Lawyer Note",
        content_text:
          `CHAMBER WORKING NOTE · ${item.case_ref}\n` +
          `Practice Area: ${item.practice_area} · Current Status: ${item.status}\n` +
          `Key Action: Cross-check annexures uploaded by ${item.client_name} against limitation & jurisdiction benchmarks prior to next ${item.court_level} listing.`,
      },
    ],
    vakalatnama_status: item.status === "closed" ? "Filed in Court" : "Executed by Client",
    scratchpad: `Prepare indexed paperbook for ${item.title} (${item.court_level}). Verify all original annexures from ${item.client_name}.`,
    client_messages: [
      {
        sender: "client",
        body: `Hello Advocate, I have shared the primary documents for ${item.title} (${item.case_ref}). Looking forward to your legal review.`,
        attachmentTitle: `${item.case_ref}_Primary_Pleading.pdf`,
        readStatus: "Read",
        hoursAgo: 18,
      },
      {
        sender: "lawyer",
        body: `Received your file for ${item.case_ref}. I have indexed the preliminary brief and key facts under ${item.court_level} jurisdiction.`,
        readStatus: "Read",
        hoursAgo: 12,
      },
    ],
    records: [
      {
        category: "Evidence Log",
        title: `Indexed Client Annexures (${item.case_ref})`,
        filingDate: item.received_at.slice(0, 10),
        referenceNo: `${item.case_ref}/DOC-01`,
        notes: item.key_facts[0] || item.summary,
      },
      {
        category: "Filed Petition",
        title: `${item.practice_area} Filing Dossier — ${item.court_level}`,
        filingDate: item.received_at.slice(0, 10),
        referenceNo: `${item.case_ref}/PET-01`,
        notes: item.summary,
      },
    ],
    results: [
      {
        orderTitle:
          item.status === "closed"
            ? `Final Disposal / Relief Order (${item.case_ref})`
            : `Registry Filing & Initial Procedural Order (${item.case_ref})`,
        courtName: item.court_level,
        bench: "Presiding Division Bench",
        orderDate: item.received_at.slice(0, 10),
        outcome: item.status === "closed" ? "Decree / Disposal" : "Directions Issued",
        summary: item.key_facts[item.key_facts.length - 1] || item.summary,
        operativeOrder: `MATTER REF ${item.case_ref}: ${item.summary} Parties directed to maintain structured filings and comply with procedural timelines before ${item.court_level}.`,
      },
    ],
    hearings: [
      {
        date: item.status === "closed" ? item.received_at.slice(0, 10) : "2026-12-11",
        time: "11:00 AM",
        courtRoom: "Court Room 07",
        bench: `${item.court_level} Roster Bench`,
        stage:
          item.status === "closed"
            ? "Final Order Pronounced"
            : "Arguments & Documentary Consideration",
        actionItem: `Carry bound paperbook & citation compilation for ${item.practice_area}`,
        actionDone: item.status === "closed",
        status: item.status === "closed" ? "Completed" : "Upcoming",
      },
    ],
    appointments: [
      {
        title: `${item.practice_area} Strategy Conference`,
        date: "2026-12-04",
        timeSlot: "03:00 PM – 03:30 PM",
        mode: "Video Consultation",
        status: "Confirmed",
        notes: `Review documentary gaps with ${item.client_name}.`,
      },
    ],
    initialOutput: {
      title: `Case Brief: ${item.case_ref}`,
      content: `${item.summary} (${item.key_facts.join("; ")})`,
    },
  };
}

/** Generates a deterministic UUID v4-formatted identifier from a seed string. */
export function deterministicUuid(seed: string): string {
  const hash = crypto.createHash("sha256").update(seed).digest();
  const bytes = Uint8Array.from(hash.subarray(0, 16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Buffer.from(bytes).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function buildCaseDocumentsSeed(
  caseItem: CaseShowcaseRecord,
  lawyerProfileId: string
): CaseDocumentRecord[] {
  const tpl = TEMPLATES_BY_REF[caseItem.case_ref] ?? buildGenericTemplate(caseItem);
  const nowIso = caseItem.created_at || new Date(Date.UTC(2026, 10, 28, 12, 0, 0)).toISOString();

  return tpl.documents.map((doc) => ({
    id: deterministicUuid(`doc:${caseItem.id}:${doc.title}`),
    case_id: caseItem.id,
    lawyer_profile_id: lawyerProfileId,
    client_user_id: caseItem.client_user_id ?? null,
    title: doc.title,
    doc_type: doc.doc_type,
    mime_type: doc.mime_type,
    file_size_bytes: doc.file_size_bytes,
    source_tag: doc.source_tag,
    selected_for_ai: true,
    content_text: doc.content_text,
    storage_bucket: null,
    storage_path: null,
    extraction_status: "completed" as const,
    extraction_error: null,
    created_at: nowIso,
    updated_at: nowIso,
  }));
}

export function buildCaseWorkspaceSeed(
  caseItem: CaseShowcaseRecord,
  lawyerProfileId: string,
  _documents: CaseDocumentRecord[]
): CaseWorkspaceState {
  const tpl = TEMPLATES_BY_REF[caseItem.case_ref] ?? buildGenericTemplate(caseItem);
  const anchorMs =
    Date.parse(caseItem.received_at) || Date.UTC(2026, 10, 28, 12, 0, 0);
  const nowIso = new Date(anchorMs).toISOString();
  void _documents;

  const clientMessages: CaseClientMessage[] = tpl.client_messages.map((m, idx) => ({
    id: deterministicUuid(`msg:${caseItem.id}:${idx}:${m.sender}`),
    sender: m.sender,
    senderName: m.sender === "client" ? caseItem.client_name : "Advocate (You)",
    body: m.body,
    attachmentTitle: m.attachmentTitle ?? null,
    readStatus: m.readStatus,
    createdAt: new Date(anchorMs - m.hoursAgo * 3600 * 1000).toISOString(),
  }));

  return {
    case_id: caseItem.id,
    lawyer_profile_id: lawyerProfileId,
    client_user_id: caseItem.client_user_id ?? null,
    vakalatnama_status: tpl.vakalatnama_status,
    scratchpad: tpl.scratchpad,
    ai_messages: [],
    client_messages: clientMessages,
    records: tpl.records.map((r, idx) => ({
      id: deterministicUuid(`rec:${caseItem.id}:${idx}`),
      ...r,
    })),
    results: tpl.results.map((r, idx) => ({
      id: deterministicUuid(`res:${caseItem.id}:${idx}`),
      ...r,
    })),
    hearings: tpl.hearings.map((h, idx) => ({
      id: deterministicUuid(`hrg:${caseItem.id}:${idx}`),
      ...h,
    })),
    appointments: tpl.appointments.map((a, idx) => ({
      id: deterministicUuid(`apt:${caseItem.id}:${idx}`),
      ...a,
    })),
    saved_outputs: [
      {
        id: deterministicUuid(`out:${caseItem.id}:0`),
        title: tpl.initialOutput.title,
        content: tpl.initialOutput.content,
        createdAt: nowIso,
      },
    ],
    ai_overview: null,
    ai_overview_updated_at: null,
    ai_analysis: null,
    ai_analysis_updated_at: null,
    created_at: nowIso,
    updated_at: nowIso,
  };
}
