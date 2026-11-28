import { z } from "zod";
import { AVAILABILITY_DAYS } from "@/lib/constants/legal-data";

export const jurisdictionPairSchema = z.object({
  state: z.string().trim().min(2).max(80),
  court: z.string().trim().min(2).max(160),
});

/**
 * Strictly whitelisted editable practice & modal profile fields.
 * `.strict()` rejects any attempt to submit locked credentials, stats, or status fields.
 */
export const profileUpdateSchema = z
  .object({
    preferredStates: z
      .array(z.string().trim().min(2).max(80))
      .max(20, "Select up to 20 states."),
    preferredJurisdictions: z
      .array(jurisdictionPairSchema)
      .max(40, "Select up to 40 specific court jurisdictions.")
      .optional(),
    courtLevels: z
      .array(z.string().trim().min(2).max(80))
      .min(1, "Select at least one court level.")
      .max(6),
    caseCategories: z
      .array(z.string().trim().min(2).max(60))
      .min(1, "Add at least one case category / skill tag.")
      .max(15, "Maximum 15 skill tags allowed."),
    consultationMode: z.enum(["in_person", "video", "both"]).optional(),
    languagesSpoken: z
      .array(z.string().trim().min(2).max(40))
      .min(1, "Add at least one spoken language.")
      .max(15),
    officeCity: z
      .string()
      .trim()
      .min(2, "Enter your chamber / office city.")
      .max(100),
    bio: z
      .string()
      .trim()
      .min(10, "Bio must be at least 10 characters.")
      .max(500, "Bio cannot exceed 500 characters."),
    sessionFeeInr: z
      .union([z.coerce.number().int().min(0).max(500000), z.null()])
      .optional(),
    availabilityDays: z
      .array(z.enum(AVAILABILITY_DAYS))
      .max(7)
      .optional(),
    availabilitySlot: z.string().trim().max(80).nullable().optional(),
    education: z.string().trim().max(180).nullable().optional(),
  })
  .strict();

export type ProfileUpdateInput = z.infer<typeof profileUpdateSchema>;

export const showcaseStatusUpdateSchema = z.object({
  status: z.enum(["new_inquiry", "active", "closed"]),
});
