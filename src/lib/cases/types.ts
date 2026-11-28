export type CaseDocumentSourceTag = "Client Upload" | "Lawyer Note";
export type CaseDocumentType = "pdf" | "docx" | "image" | "note";
export type ExtractionStatus = "pending" | "completed" | "failed";

export type CaseWorkspaceTool =
  | "ai_talk"
  | "direct_talk"
  | "records"
  | "results"
  | "hearings"
  | "appointments";

export type VakalatnamaStatus =
  | "Not Filed"
  | "Executed by Client"
  | "Filed in Court";

export interface CaseDocumentRecord {
  id: string;
  case_id: string;
  lawyer_profile_id: string;
  client_user_id: string | null;
  title: string;
  doc_type: CaseDocumentType;
  mime_type: string;
  file_size_bytes: number;
  source_tag: CaseDocumentSourceTag;
  selected_for_ai: boolean;
  content_text: string;
  storage_bucket: string | null;
  storage_path: string | null;
  extraction_status?: ExtractionStatus;
  extraction_error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CaseAiMessage {
  id: string;
  role: "assistant" | "user";
  content: string;
  citations: string[];
  createdAt: string;
}

export interface CaseClientMessage {
  id: string;
  sender: "client" | "lawyer";
  senderName: string;
  body: string;
  attachmentTitle?: string | null;
  attachmentDocId?: string | null;
  readStatus: "Sent" | "Delivered" | "Read";
  deletedForClient?: boolean;
  deletedForLawyer?: boolean;
  deletedForEveryone?: boolean;
  deletedAt?: string | null;
  createdAt: string;
}

export interface CaseRecordEntry {
  id: string;
  category: "Evidence Log" | "Filed Petition" | "Statutory Notice" | "Annexure";
  title: string;
  filingDate: string;
  referenceNo: string;
  notes: string;
  isPrivate?: boolean;
}

export interface CaseResultEntry {
  id: string;
  orderTitle: string;
  courtName: string;
  bench: string;
  orderDate: string;
  outcome:
    | "Interim Stay"
    | "Bail / Protection Granted"
    | "Relief Granted"
    | "Directions Issued"
    | "Decree / Disposal"
    | "Notice Issued";
  summary: string;
  operativeOrder: string;
}

export interface CaseHearingEntry {
  id: string;
  date: string;
  time: string;
  courtRoom: string;
  bench: string;
  stage: string;
  actionItem: string;
  actionDone: boolean;
  status: "Upcoming" | "Completed" | "Adjourned";
}

export interface CaseAppointmentEntry {
  id: string;
  title: string;
  date: string;
  timeSlot: string;
  mode: "In-Person Chambers" | "Video Consultation";
  status:
    | "Proposed"
    | "Confirmed"
    | "Reschedule Requested"
    | "Completed"
    | "Cancelled";
  notes: string;
  rescheduleNote?: string | null;
}

export interface CaseSavedOutput {
  id: string;
  title: string;
  content: string;
  createdAt: string;
}

export interface ClientAiMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: string;
}

export interface ClientAiConversationRecord {
  id: string;
  client_user_id: string;
  case_id: string | null;
  title: string;
  messages: ClientAiMessage[];
  created_at: string;
  updated_at: string;
}

export interface CaseWorkspaceState {
  case_id: string;
  lawyer_profile_id: string;
  client_user_id: string | null;
  vakalatnama_status: VakalatnamaStatus;
  scratchpad: string;
  ai_messages: CaseAiMessage[];
  client_messages: CaseClientMessage[];
  records: CaseRecordEntry[];
  results: CaseResultEntry[];
  hearings: CaseHearingEntry[];
  appointments: CaseAppointmentEntry[];
  saved_outputs: CaseSavedOutput[];
  ai_overview?: string | null;
  ai_overview_updated_at?: string | null;
  ai_analysis?: string | null;
  ai_analysis_updated_at?: string | null;
  ai_talk_summary?: string | null;
  ai_talk_summary_updated_at?: string | null;
  created_at: string;
  updated_at: string;
}

export const WORKSPACE_TOOLS: Array<{
  key: CaseWorkspaceTool;
  label: string;
  shortDesc: string;
}> = [
  { key: "ai_talk", label: "AI Talk", shortDesc: "Source-cited counsel brief" },
  { key: "direct_talk", label: "Direct Talk", shortDesc: "Client thread & receipts" },
  { key: "records", label: "Records", shortDesc: "Filings & private scratchpad" },
  { key: "results", label: "Results", shortDesc: "Court orders & copies" },
  { key: "hearings", label: "Hearings", shortDesc: "Dates, bench & action items" },
  { key: "appointments", label: "Appointments", shortDesc: "Chambers & video slots" },
];
