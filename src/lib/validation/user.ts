import { z } from "zod";

export const userIntakeAnswerSchema = z.object({
  question: z.string().trim().min(2).max(500),
  answer: z.string().trim().min(1).max(2000),
});

export const createUserCaseSchema = z.object({
  title: z.string().trim().min(3, "Case summary title is required.").max(180),
  description: z
    .string()
    .trim()
    .min(10, "Please describe your legal matter (at least 10 characters).")
    .max(5000),
  category: z.string().trim().min(2).max(80),
  city: z.string().trim().max(100).optional(),
  selectedLawyerProfileId: z.string().uuid().nullable().optional(),
  answers: z.array(userIntakeAnswerSchema).max(10).default([]),
});

export type CreateUserCaseInput = z.infer<typeof createUserCaseSchema>;

export const userClientMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty.").max(4000),
});

export const userAskAiSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, "Enter a legal question.").max(4000),
  caseId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
});
