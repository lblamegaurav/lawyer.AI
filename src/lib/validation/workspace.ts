import { z } from "zod";

export const toggleDocumentSelectionSchema = z.object({
  selected_for_ai: z.boolean(),
});

export const createNoteDocumentSchema = z.object({
  title: z.string().trim().min(2, "Enter a document or note title.").max(180),
  contentText: z.string().trim().min(5, "Note content cannot be empty.").max(250000),
  sourceTag: z.enum(["Client Upload", "Lawyer Note"]).default("Lawyer Note"),
});

export const aiPromptSchema = z.object({
  prompt: z.string().trim().min(2, "Enter a legal prompt or question.").max(50000),
  selectedDocumentIds: z.array(z.string().uuid()).max(100).optional(),
  focusedDocumentName: z.string().trim().max(240).optional(),
});

export const workspaceMutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("send_client_message"),
    body: z.string().trim().min(1, "Message cannot be empty.").max(50000),
    attachmentTitle: z.string().trim().max(200).nullable().optional(),
  }),
  z.object({
    action: z.literal("delete_client_message"),
    messageId: z.string().uuid(),
    mode: z.enum(["for_me", "for_everyone"]),
  }),
  z.object({
    action: z.literal("mark_client_messages_read"),
  }),
  z.object({
    action: z.literal("save_records_meta"),
    vakalatnamaStatus: z.enum(["Not Filed", "Executed by Client", "Filed in Court"]),
    scratchpad: z.string().max(100000),
  }),
  z.object({
    action: z.literal("add_record"),
    category: z.enum(["Evidence Log", "Filed Petition", "Statutory Notice", "Annexure"]),
    title: z.string().trim().min(2).max(240),
    filingDate: z.string().trim().min(4).max(30),
    referenceNo: z.string().trim().min(1).max(80),
    notes: z.string().trim().max(20000),
    isPrivate: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("add_result"),
    orderTitle: z.string().trim().min(2).max(240),
    courtName: z.string().trim().min(2).max(200),
    bench: z.string().trim().min(2).max(160),
    orderDate: z.string().trim().min(4).max(30),
    outcome: z.enum([
      "Interim Stay",
      "Bail / Protection Granted",
      "Relief Granted",
      "Directions Issued",
      "Decree / Disposal",
      "Notice Issued",
    ]),
    summary: z.string().trim().min(4).max(20000),
    operativeOrder: z.string().trim().min(4).max(50000),
  }),
  z.object({
    action: z.literal("add_hearing"),
    date: z.string().trim().min(4).max(30),
    time: z.string().trim().min(2).max(40),
    courtRoom: z.string().trim().min(1).max(120),
    bench: z.string().trim().min(2).max(160),
    stage: z.string().trim().min(2).max(240),
    actionItem: z.string().trim().max(5000),
  }),
  z.object({
    action: z.literal("toggle_hearing_action"),
    hearingId: z.string().uuid(),
    actionDone: z.boolean(),
  }),
  z.object({
    action: z.literal("add_appointment"),
    title: z.string().trim().min(2).max(220),
    date: z.string().trim().min(4).max(30),
    timeSlot: z.string().trim().min(2).max(80),
    mode: z.enum(["In-Person Chambers", "Video Consultation"]),
    notes: z.string().trim().max(5000),
  }),
  z.object({
    action: z.literal("update_appointment_status"),
    appointmentId: z.string().uuid(),
    status: z.enum([
      "Proposed",
      "Confirmed",
      "Reschedule Requested",
      "Completed",
      "Cancelled",
    ]),
  }),
  z.object({
    action: z.literal("save_output"),
    title: z.string().trim().min(2).max(220),
    content: z.string().trim().min(4).max(100000),
  }),
  z.object({
    action: z.literal("delete_output"),
    outputId: z.string().uuid(),
  }),
]);

export type WorkspaceMutationInput = z.infer<typeof workspaceMutationSchema>;
