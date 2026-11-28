import { describe, expect, it } from "vitest";
import {
  barEnrollmentSchema,
  copNumberSchema,
  indianMobileSchema,
  strongPasswordSchema,
  yearOfEnrollmentSchema,
} from "@/lib/validation/auth";
import {
  profileUpdateSchema,
  showcaseStatusUpdateSchema,
} from "@/lib/validation/profile";
import { DEFAULT_SHOWCASE_CASES } from "@/lib/constants/legal-data";

describe("Bar Credentials & Identity Validation", () => {
  it("normalizes and validates Indian Bar Enrollment Numbers", () => {
    expect(barEnrollmentSchema.parse(" up/04512/2019 ")).toBe("UP/04512/2019");
    expect(barEnrollmentSchema.parse("d/1234/2020")).toBe("D/1234/2020");
    expect(() => barEnrollmentSchema.parse("UP-04512-2019")).toThrow();
    expect(() => barEnrollmentSchema.parse("UP/04512/1959")).toThrow();
    expect(() =>
      barEnrollmentSchema.parse(`UP/04512/${new Date().getFullYear() + 1}`)
    ).toThrow();
  });

  it("normalizes and validates COP numbers", () => {
    expect(copNumberSchema.parse(" cop/up/2020/09124 ")).toBe("COP/UP/2020/09124");
    expect(() => copNumberSchema.parse("12")).toThrow();
  });

  it("enforces enrollment year bounds 1960..currentYear", () => {
    const currentYear = new Date().getFullYear();
    expect(yearOfEnrollmentSchema.parse("1960")).toBe(1960);
    expect(yearOfEnrollmentSchema.parse(currentYear)).toBe(currentYear);
    expect(() => yearOfEnrollmentSchema.parse(1959)).toThrow();
    expect(() => yearOfEnrollmentSchema.parse(currentYear + 1)).toThrow();
  });

  it("normalizes Indian mobile numbers to +91 format", () => {
    expect(indianMobileSchema.parse("9876543210")).toBe("+919876543210");
    expect(indianMobileSchema.parse("09876543210")).toBe("+919876543210");
    expect(indianMobileSchema.parse("+91 98765 43210")).toBe("+919876543210");
    expect(() => indianMobileSchema.parse("1234567890")).toThrow();
  });

  it("enforces strong password complexity", () => {
    expect(strongPasswordSchema.safeParse("Weakpass1").success).toBe(false);
    expect(strongPasswordSchema.safeParse("weakpass1!").success).toBe(false);
    expect(strongPasswordSchema.safeParse("Str0ng@Pass").success).toBe(true);
  });

  it("strictly rejects attempts to mutate locked identity fields or system metrics in profileUpdateSchema", () => {
    const validPayload = {
      preferredStates: ["Delhi", "Uttar Pradesh"],
      preferredJurisdictions: [
        { state: "Delhi", court: "Delhi High Court" },
        { state: "Uttar Pradesh", court: "Allahabad High Court" },
      ],
      courtLevels: ["High Court"],
      caseCategories: ["Corporate", "Civil Litigation"],
      consultationMode: "both" as const,
      languagesSpoken: ["English", "Hindi"],
      officeCity: "Greater Noida, UP",
      bio: "Advocate practicing corporate, commercial, and civil litigation before High Courts.",
      sessionFeeInr: 3500,
      availabilityDays: ["Mon", "Wed", "Fri"] as const,
      availabilitySlot: "Full Chamber Hours (10:00 AM – 06:00 PM)",
      education: "LL.B., Campus Law Centre, DU",
    };

    expect(profileUpdateSchema.safeParse(validPayload).success).toBe(true);

    // Enforces 500-char Bio cap for Profile Modal
    expect(
      profileUpdateSchema.safeParse({
        ...validPayload,
        bio: "x".repeat(501),
      }).success
    ).toBe(false);

    // Attempted tampering with locked credentials, stats, or status fields
    expect(
      profileUpdateSchema.safeParse({
        ...validPayload,
        barEnrollmentNumber: "D/9999/2024",
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        ...validPayload,
        rating: 5.0,
      }).success
    ).toBe(false);

    expect(
      profileUpdateSchema.safeParse({
        ...validPayload,
        verificationStatus: "active",
      }).success
    ).toBe(false);
  });

  it("validates showcase case statuses and newest-first showcase ordering", () => {
    expect(showcaseStatusUpdateSchema.safeParse({ status: "new_inquiry" }).success).toBe(true);
    expect(showcaseStatusUpdateSchema.safeParse({ status: "active" }).success).toBe(true);
    expect(showcaseStatusUpdateSchema.safeParse({ status: "closed" }).success).toBe(true);
    expect(showcaseStatusUpdateSchema.safeParse({ status: "invalid" }).success).toBe(false);

    expect(DEFAULT_SHOWCASE_CASES.length).toBeGreaterThanOrEqual(6);
    for (let i = 1; i < DEFAULT_SHOWCASE_CASES.length; i++) {
      expect(
        Date.parse(DEFAULT_SHOWCASE_CASES[i - 1].received_at) >=
          Date.parse(DEFAULT_SHOWCASE_CASES[i].received_at)
      ).toBe(true);
    }
  });
});
