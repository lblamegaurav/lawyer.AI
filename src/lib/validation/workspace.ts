import { z } from "zod";

export const toggleDocumentSelectionSchema = z.object({
  selected_for_ai: z.boolean(),
});

export const createNoteDocumentSchema = z.object({
  title: z.string().trim().min(2, "Enter a document or note title.").max(120),
  contentText: z.string().trim().min(5, "Note content cannot be empty.").max(20000),
  sourceTag: z.enum(["Client Upload", "Lawyer Note"]).default("Lawyer Note"),
});

export const aiPromptSchema = z.object({
  prompt: z.string().trim().min(2, "Enter a legal prompt or question.").max(4000),
  selectedDocumentIds: z.array(z.string().uuid()).max(50).optional(),
  focusedDocumentName: z.string().trim().max(200).optional(),
});

export const workspaceMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_client_message"),
    body: z.string().trim().min(1, "Message cannot be empty.").max(4000),
    attachmentTitle: z.string().trim().max(160).nullable().optional(),
  }),
  z.object({
    action: z.literal("save_records_meta"),
    vakalatnamaStatus: z.enum(["Not Filed", "Executed by Client", "Filed in Court"]),
    scratchpad: z.string().max(10000),
  }),
  z.object({
    action: z.literal("add_record"),
    category: z.enum(["Evidence Log", "Filed Petition", "Statutory Notice", "Annexure"]),
    title: z.string().trim().min(2).max(200),
    filingDate: z.string().trim().min(4).max(30),
    referenceNo: z.string().trim().min(1).max(60),
    notes: z.string().trim().max(1500),
  }),
  z.object({
    action: z.literal("add_result"),
    orderTitle: z.string().trim().min(2).max(200),
    courtName: z.string().trim().min(2).max(160),
    bench: z.string().trim().min(2).max(120),
    orderDate: z.string().trim().min(4).max(30),
    outcome: z.enum([
      "Interim Stay",
      "Bail / Protection Granted",
      "Relief Granted",
      "Directions Issued",
      "Decree / Disposal",
      "Notice Issued",
    ]),
    summary: z.string().trim().min(4).max(1000),
    operativeOrder: z.string().trim().min(4).max(4000),
  }),
  z.object({
    action: z.literal("add_hearing"),
    date: z.string().trim().min(4).max(30),
    time: z.string().trim().min(2).max(40),
    courtRoom: z.string().trim().min(1).max(80),
    bench: z.string().trim().min(2).max(120),
    stage: z.string().trim().min(2).max(180),
    actionItem: z.string().trim().max(500),
  }),
  z.object({
    action: z.literal("toggle_hearing_action"),
    hearingId: z.string().uuid(),
    actionDone: z.boolean(),
  }),
  z.object({
    action: z.literal("add_appointment"),
    title: z.string().trim().min(2).max(180),
    date: z.string().trim().min(4).max(30),
    timeSlot: z.string().trim().min(2).max(60),
    mode: z.enum(["In-Person Chambers", "Video Consultation"]),
    notes: z.string().trim().max(600),
  }),
  z.object({
    action: z.literal("update_appointment_status"),
    appointmentId: z.string().uuid(),
    status: z.enum(["Proposed", "Confirmed", "Completed"]),
  }),
  z.object({
    action: z.literal("save_output"),
    title: z.string().trim().min(2).max(160),
    content: z.string().trim().min(4).max(4000),
  }),
  z.object({
    action: z.literal("delete_output"),
    outputId: z.string().uuid(),
  }),
]);

export type WorkspaceMutationInput = z.infer<typeof workspaceMutationSchema>;
