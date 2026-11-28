import { z } from "zod";
import {
  CASE_CATEGORIES,
  COURT_LEVEL_TIERS,
  LANGUAGES_SPOKEN,
} from "@/lib/constants/legal-data";

export const jurisdictionPairSchema = z.object({
  state: z.string().trim().min(2).max(80),
  court: z.string().trim().min(2).max(160),
});

/**
 * Strictly whitelisted editable practice fields.
 * `.strict()` rejects any attempt to submit locked credentials or status fields.
 */
export const profileUpdateSchema = z
  .object({
    preferredStates: z
      .array(z.string().trim().min(2).max(80))
      .max(20, "Select up to 20 states."),
    preferredJurisdictions: z
      .array(jurisdictionPairSchema)
      .max(40, "Select up to 40 specific court jurisdictions."),
    courtLevels: z
      .array(z.enum(COURT_LEVEL_TIERS))
      .min(1, "Select at least one court level.")
      .max(4),
    caseCategories: z
      .array(z.enum(CASE_CATEGORIES))
      .min(1, "Select at least one case category.")
      .max(7),
    consultationMode: z.enum(["in_person", "video", "both"]),
    languagesSpoken: z
      .array(z.enum(LANGUAGES_SPOKEN))
      .min(1, "Select at least one spoken language.")
      .max(13),
    officeCity: z
      .string()
      .trim()
      .min(2, "Enter your primary chamber / office city.")
      .max(100),
    bio: z
      .string()
      .trim()
      .min(30, "Professional bio must be at least 30 characters.")
      .max(2000, "Professional bio cannot exceed 2000 characters."),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;
