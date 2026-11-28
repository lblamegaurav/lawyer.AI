import { z } from "zod";

export const userIntakeAnswerSchema = z.object({
  question: z.string().trim().min(2).max(2000),
  answer: z.string().trim().min(1).max(20000),
});

export const createUserCaseSchema = z.object({
  title: z.string().trim().min(3, "Case summary title is required.").max(240),
  description: z
    .string()
    .trim()
    .min(10, "Please describe your legal matter (at least 10 characters).")
    .max(100000),
  category: z.string().trim().min(2).max(80),
  city: z.string().trim().max(120).optional(),
  selectedLawyerProfileId: z.string().uuid().nullable().optional(),
  answers: z.array(userIntakeAnswerSchema).max(25).default([]),
});

export type CreateUserCaseInput = z.infer<typeof createUserCaseSchema>;

export const userClientMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty.").max(50000),
  attachmentTitle: z.string().trim().max(200).nullable().optional(),
});

export const deleteClientMessageSchema = z.object({
  messageId: z.string().uuid(),
  mode: z.enum(["for_me", "for_everyone"]),
});

export const userAppointmentResponseSchema = z.object({
  status: z.enum(["Confirmed", "Reschedule Requested"]),
  note: z.string().trim().max(1000).optional(),
});

export const userAskAiSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Enter a legal question.").max(50000),
  caseId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
});
