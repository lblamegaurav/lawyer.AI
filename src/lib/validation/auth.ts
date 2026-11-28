import { z } from "zod";
import { INDIAN_STATE_BAR_COUNCILS } from "@/lib/constants/legal-data";

export const BAR_ENROLLMENT_REGEX = /^[A-Z]{1,4}\/[0-9]{1,7}\/(19[6-9][0-9]|20[0-9]{2})$/;
export const COP_NUMBER_REGEX = /^[A-Z0-9][A-Z0-9/-]{3,30}[A-Z0-9]$/;
export const INDIAN_MOBILE_REGEX = /^\+91[6-9]\d{9}$/;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeIndianMobile(raw: string): string {
  const stripped = raw.replace(/[\s\-()]/g, "");
  if (/^[6-9]\d{9}$/.test(stripped)) {
    return `+91${stripped}`;
  }
  if (/^0[6-9]\d{9}$/.test(stripped)) {
    return `+91${stripped.slice(1)}`;
  }
  if (/^91[6-9]\d{9}$/.test(stripped)) {
    return `+${stripped}`;
  }
  return stripped;
}

export function normalizeBarEnrollmentNumber(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

export function normalizeCopNumber(raw: string): string {
  return raw.trim().replace(/\s+/g, "").toUpperCase();
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

export const strongPasswordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters long.")
  .max(128, "Password must not exceed 128 characters.")
  .regex(/[A-Z]/, "Password must include at least one uppercase letter.")
  .regex(/[a-z]/, "Password must include at least one lowercase letter.")
  .regex(/[0-9]/, "Password must include at least one numeric digit.")
  .regex(
    /[^A-Za-z0-9]/,
    "Password must include at least one special character (e.g. @, #, $, !)."
  );

export const barEnrollmentSchema = z
  .string()
  .transform(normalizeBarEnrollmentNumber)
  .refine((val) => BAR_ENROLLMENT_REGEX.test(val), {
    message:
      "Enter a valid State Bar Enrollment Number (e.g., UP/04512/2019 or D/1234/2020).",
  })
  .refine((val) => {
    const yearStr = val.split("/")[2];
    const year = Number.parseInt(yearStr ?? "", 10);
    return Number.isFinite(year) && year >= 1960 && year <= getCurrentYear();
  }, {
    message: "Enrollment year suffix in Bar Enrollment Number must be between 1960 and current year.",
  });

export const copNumberSchema = z
  .string()
  .transform(normalizeCopNumber)
  .refine((val) => COP_NUMBER_REGEX.test(val), {
    message:
      "Enter a valid AIBE / Certificate of Practice (COP) number (5–32 alphanumeric characters, '/' or '-').",
  });

export const yearOfEnrollmentSchema = z.coerce
  .number()
  .int("Year of enrollment must be a whole year.")
  .refine((y) => y >= 1960 && y <= getCurrentYear(), {
    message: `Year of enrollment must be between 1960 and ${getCurrentYear()}.`,
  });

export const indianMobileSchema = z
  .string()
  .transform(normalizeIndianMobile)
  .refine((val) => INDIAN_MOBILE_REGEX.test(val), {
    message: "Enter a valid 10-digit Indian mobile number (+91).",
  });

export const emailSchema = z
  .string()
  .transform(normalizeEmail)
  .pipe(z.string().email("Enter a valid email address.").max(254));

export const otpSendSchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    purpose: z.enum(["registration", "login_2fa"]).default("registration"),
    target: emailSchema,
  }),
  z.object({
    channel: z.literal("sms"),
    purpose: z.enum(["registration", "login_2fa"]).default("registration"),
    target: indianMobileSchema,
  }),
]);

export const otpVerifySchema = z.discriminatedUnion("channel", [
  z.object({
    channel: z.literal("email"),
    purpose: z.enum(["registration", "login_2fa"]).default("registration"),
    target: emailSchema,
    code: z.string().trim().regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
  }),
  z.object({
    channel: z.literal("sms"),
    purpose: z.enum(["registration", "login_2fa"]).default("registration"),
    target: indianMobileSchema,
    code: z.string().trim().regex(/^\d{6}$/, "OTP must be exactly 6 digits."),
  }),
]);

export const lawyerRegistrationFieldsSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(3, "Full name must match your Bar Council Certificate (min 3 characters).")
    .max(160, "Full name cannot exceed 160 characters.")
    .regex(/^[a-zA-Z.\s'-]+$/, "Full name may only contain letters, spaces, periods, hyphens, and apostrophes."),
  email: emailSchema,
  mobileNumber: indianMobileSchema,
  password: strongPasswordSchema,
  stateBarCouncil: z.enum(INDIAN_STATE_BAR_COUNCILS, {
    error: "Select a recognized State Bar Council of India.",
  }),
  barEnrollmentNumber: barEnrollmentSchema,
  copNumber: copNumberSchema,
  yearOfEnrollment: yearOfEnrollmentSchema,
  emailVerificationToken: z.string().min(10, "Email OTP verification is required."),
  mobileVerificationToken: z.string().min(10, "Mobile OTP verification is required."),
});

export const lawyerLoginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your Bar Enrollment Number, Email, or Mobile Number.")
    .max(254),
  password: z.string().min(1, "Password is required.").max(128),
  useOtpChallenge: z.boolean().optional().default(false),
  otpChannel: z.enum(["email", "sms"]).optional().default("email"),
});

export const loginVerifyOtpSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit verification code."),
});

export const lawyerResubmitSchema = z.object({
  stateBarCouncil: z.enum(INDIAN_STATE_BAR_COUNCILS).optional(),
  barEnrollmentNumber: barEnrollmentSchema.optional(),
  copNumber: copNumberSchema.optional(),
  yearOfEnrollment: yearOfEnrollmentSchema.optional(),
  resubmissionNote: z.string().trim().max(500).optional(),
});
