import { z } from "zod";

export const adminLoginSchema = z.object({
  email: z.string().trim().email("Enter the authorized registrar email.").max(254),
  masterPassword: z.string().min(1, "Master password is required.").max(256),
  pin: z.string().trim().regex(/^\d{6}$/, "Security PIN must be exactly 6 numeric digits."),
});

export const adminApproveSchema = z.object({
  checklist: z.object({
    fullNameMatchesDocs: z.literal(true, {
      error: "Confirm full name matches Government ID & Bar Certificate.",
    }),
    barCredentialsVerified: z.literal(true, {
      error: "Confirm Bar Enrollment Number & State Bar Council are verified.",
    }),
    photoMatchesApplicant: z.literal(true, {
      error: "Confirm photograph on ID matches the applicant.",
    }),
  }),
});

export const adminRejectSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(10, "Provide a clear rejection reason (minimum 10 characters).")
    .max(500, "Rejection reason cannot exceed 500 characters."),
});

export const adminSuspendSchema = z.object({
  action: z.enum(["suspend", "reinstate"]).default("suspend"),
  reason: z
    .string()
    .trim()
    .min(10, "Provide a clear audit reason (minimum 10 characters).")
    .max(500, "Reason cannot exceed 500 characters."),
});
