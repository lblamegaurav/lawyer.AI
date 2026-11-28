"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Briefcase,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clock,
  GraduationCap,
  IndianRupee,
  Languages,
  Lock,
  LogOut,
  MapPin,
  PenLine,
  Plus,
  Save,
  Scale,
  ShieldCheck,
  Star,
  Users,
  X,
} from "lucide-react";
import type {
  LawyerContext,
  LawyerProfileRecord,
} from "@/lib/auth/lawyer-session";
import {
  AVAILABILITY_DAYS,
  AVAILABILITY_SLOTS,
  CASE_CATEGORIES,
  COURT_LEVEL_TIERS,
  LANGUAGES_SPOKEN,
  PREFERRED_STATE_OPTIONS,
} from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatAdvocateDisplayName, getLawyerInitials } from "@/lib/ui/format";

type ModalSection = "basics" | "practice" | "credentials";

function formatDaysSummary(days: string[]): string {
  if (days.length === 0) return "Select days";
  if (days.length <= 2) return days.join(", ");
  const ordered = AVAILABILITY_DAYS.filter((d) => days.includes(d));
  const indices = ordered.map((d) =>
    AVAILABILITY_DAYS.indexOf(d as (typeof AVAILABILITY_DAYS)[number])
  );
  const isContiguous = indices.every(
    (idx, i) => i === 0 || idx === indices[i - 1] + 1
  );
  if (isContiguous) {
    return `${ordered[0]} - ${ordered[ordered.length - 1]}`;
  }
  return ordered.join(", ");
}

function formatInr(raw: string): string {
  const num = Number.parseInt(raw.trim(), 10);
  if (!Number.isFinite(num) || num < 0) return "0";
  return num.toLocaleString("en-IN");
}

export function ProfileEditorModal({
  open,
  context,
  avatarUrl,
  onAvatarUpdated,
  onProfileSaved,
  onClose,
}: {
  open: boolean;
  context: LawyerContext;
  avatarUrl: string | null;
  onAvatarUpdated: (newUrl: string) => void;
  onProfileSaved: (updated: LawyerProfileRecord, message: string) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const { user, profile } = context;
  const currentYear = new Date().getFullYear();
  const yearsExperience = Math.max(0, currentYear - profile.year_of_enrollment);

  const [section, setSection] = useState<ModalSection>("basics");
  const [focusTarget, setFocusTarget] = useState<
    "about" | "fee" | "location" | "availability" | null
  >(null);

  const bioRef = useRef<HTMLTextAreaElement | null>(null);
  const feeRef = useRef<HTMLInputElement | null>(null);
  const cityRef = useRef<HTMLInputElement | null>(null);

  // Basics: About, Fee, Location & Availability
  const [bio, setBio] = useState((profile.bio ?? "").slice(0, 500));
  const [sessionFeeInr, setSessionFeeInr] = useState(
    profile.session_fee_inr !== null && profile.session_fee_inr !== undefined
      ? String(profile.session_fee_inr)
      : "2500"
  );
  const [officeCity, setOfficeCity] = useState(profile.office_city ?? "");
  const [availabilityDays, setAvailabilityDays] = useState<string[]>(
    profile.availability_days && profile.availability_days.length > 0
      ? profile.availability_days
      : ["Mon", "Tue", "Wed", "Thu", "Fri"]
  );
  const [availabilitySlot, setAvailabilitySlot] = useState(
    profile.availability_slot || AVAILABILITY_SLOTS[3]
  );

  // Practice & Courts
  const [caseCategories, setCaseCategories] = useState<string[]>(
    profile.case_categories.length > 0
      ? profile.case_categories
      : ["Criminal Defense", "Civil Litigation"]
  );
  const [skillDraft, setSkillDraft] = useState("");
  const [preferredStates, setPreferredStates] = useState<string[]>(
    profile.preferred_states.length > 0 ? profile.preferred_states : ["Delhi"]
  );
  const [courtLevels, setCourtLevels] = useState<string[]>(
    profile.court_levels.length > 0
      ? profile.court_levels
      : ["High Court", "District Court"]
  );

  // Credentials & Education
  const [education, setEducation] = useState(profile.education ?? "");
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(
    profile.languages_spoken.length > 0
      ? profile.languages_spoken
      : ["English", "Hindi"]
  );
  const [languageDraft, setLanguageDraft] = useState("");

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || section !== "basics" || !focusTarget) return;
    if (focusTarget === "about") bioRef.current?.focus();
    if (focusTarget === "fee") feeRef.current?.focus();
    if (focusTarget === "location") cityRef.current?.focus();
  }, [open, section, focusTarget]);

  if (!open) return null;

  const displayName = formatAdvocateDisplayName(user.full_name);
  const primarySpecialty = caseCategories[0]
    ? `${caseCategories[0]} Advocate`
    : "Verified Legal Counsel";
  const bioMissing = bio.trim().length < 10;
  const cityMissing = officeCity.trim().length < 2;

  function jumpToSection(
    targetSection: ModalSection,
    targetField?: "about" | "fee" | "location" | "availability"
  ) {
    setSection(targetSection);
    setFocusTarget(targetField ?? null);
  }

  function toggleItem(
    value: string,
    list: string[],
    setter: (v: string[]) => void
  ) {
    setter(
      list.includes(value) ? list.filter((i) => i !== value) : [...list, value]
    );
  }

  function addSkillTag(raw?: string) {
    const val = (raw ?? skillDraft).trim();
    if (!val || caseCategories.includes(val) || caseCategories.length >= 15) {
      return;
    }
    setCaseCategories([...caseCategories, val]);
    if (!raw) setSkillDraft("");
  }

  function handleSkillKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault();
      addSkillTag();
    }
  }

  function addLanguageTag(raw?: string) {
    const val = (raw ?? languageDraft).trim();
    if (!val || languagesSpoken.includes(val) || languagesSpoken.length >= 15) {
      return;
    }
    setLanguagesSpoken([...languagesSpoken, val]);
    if (!raw) setLanguageDraft("");
  }

  async function handleAvatarSelect(file: File | null) {
    if (!file) return;
    setError(null);
    if (!["image/jpeg", "image/png"].includes(file.type)) {
      setError("Profile photo must be a JPG or PNG image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError("Profile photo cannot exceed 2 MB.");
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.set("avatar", file);
      const res = await fetch("/api/lawyer/avatar", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Photo upload failed.");
        return;
      }
      onAvatarUpdated(data.avatarUrl);
    } catch {
      setError("Network error uploading profile photo.");
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleLogout() {
    setLoggingOut(true);
    setError(null);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      onClose();
      router.push("/");
      router.refresh();
    } catch {
      setError("Unable to sign out right now. Please try again.");
      setLoggingOut(false);
    }
  }

  async function handleSave() {
    setError(null);

    if (bio.trim().length < 10) {
      jumpToSection("basics", "about");
      setError("Please add at least 10 characters in About.");
      return;
    }
    if (officeCity.trim().length < 2) {
      jumpToSection("basics", "location");
      setError("Enter your chamber / office city.");
      return;
    }
    if (caseCategories.length === 0) {
      jumpToSection("practice");
      setError("Select or add at least one case category.");
      return;
    }
    if (courtLevels.length === 0) {
      jumpToSection("practice");
      setError("Select at least one court level.");
      return;
    }
    if (languagesSpoken.length === 0) {
      jumpToSection("credentials");
      setError("Add at least one spoken language.");
      return;
    }

    setSaving(true);
    try {
      const parsedFee = sessionFeeInr.trim()
        ? Number.parseInt(sessionFeeInr.trim(), 10)
        : null;

      const res = await fetch("/api/lawyer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bio: bio.trim(),
          caseCategories,
          preferredStates,
          courtLevels,
          sessionFeeInr: Number.isFinite(parsedFee) ? parsedFee : null,
          officeCity: officeCity.trim(),
          availabilityDays,
          availabilitySlot,
          education: education.trim() || null,
          languagesSpoken,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to save changes.");
        return;
      }
      onProfileSaved(data.profile as LawyerProfileRecord, "Profile updated");
    } catch {
      setError("Network error saving profile changes.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14110f]/45 backdrop-blur-md p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Advocate Profile Editor"
        className="flex w-full max-w-5xl max-h-[92vh] flex-col overflow-hidden rounded-2xl border border-[#dfd7ca] bg-[#faf8f5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Split Hero Banner (Image 2 & 3 Inspired, Warm Editorial Palette) */}
        <div className="relative border-b border-[#dfd7ca] bg-gradient-to-br from-[#ffffff] via-[#faf8f5] to-[#f2ede4] px-5 py-4 sm:px-7 sm:py-5">
          {/* Top Utility Controls: Back + Verified Enrollment on Left, Rating + Logout on Right */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to workspace"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dfd7ca] bg-[#ffffff] text-[#14110f] transition-colors hover:bg-[#f2ede4]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#166534]/25 bg-[#f0f5f1] px-2.5 py-1 font-mono text-[10px] font-medium uppercase tracking-wider text-[#166534]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Verified Counsel
                </span>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-1 font-mono text-[10px] text-[#6e5d53]">
                  <Lock className="h-3 w-3 text-[#166534]" />
                  {profile.bar_enrollment_number}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs font-semibold text-[#14110f]">
                <Star className="h-3.5 w-3.5 text-[#b45309]" />
                {Number(profile.rating ?? 4.8).toFixed(1)}
              </span>

              <button
                type="button"
                onClick={handleLogout}
                disabled={loggingOut}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd7ca] bg-[#ffffff] px-3.5 py-1.5 text-xs font-medium text-[#2c1e16] transition-colors hover:border-[#991b1b]/30 hover:bg-[#fef2f2] hover:text-[#991b1b] disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{loggingOut ? "Signing out..." : "Log out"}</span>
              </button>
            </div>
          </div>

          {/* Hero Split Body: Identity, Fee & 3 Metric Cards on Left + Portrait Uploader on Right */}
          <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-[1fr_220px] lg:grid-cols-[1fr_260px] md:items-center">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#6e5d53] truncate">
                {primarySpecialty} · {profile.state_bar_council}
              </p>

              <div className="mt-1 flex flex-wrap items-baseline justify-between gap-3">
                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14110f] truncate">
                  {displayName}
                </h2>
                <div className="flex items-baseline gap-1 font-mono">
                  <span className="text-xl sm:text-2xl font-bold text-[#2c1e16]">
                    ₹{formatInr(sessionFeeInr)}
                  </span>
                  <span className="text-xs text-[#6e5d53]">/ session</span>
                </div>
              </div>

              {/* 3 Architectural Stat Tiles (Matching Image 3) */}
              <div className="mt-4 grid grid-cols-3 gap-2.5 sm:gap-3">
                <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff]/90 px-3.5 py-3">
                  <div className="flex items-center justify-between text-[#6e5d53]">
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                      Experience
                    </span>
                    <Briefcase className="h-3.5 w-3.5 text-[#2c1e16]" />
                  </div>
                  <p className="mt-1.5 font-mono text-base sm:text-lg font-bold text-[#14110f]">
                    {yearsExperience} Yrs
                  </p>
                </div>

                <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff]/90 px-3.5 py-3">
                  <div className="flex items-center justify-between text-[#6e5d53]">
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                      Rating
                    </span>
                    <Star className="h-3.5 w-3.5 text-[#b45309]" />
                  </div>
                  <p className="mt-1.5 font-mono text-base sm:text-lg font-bold text-[#14110f]">
                    {Number(profile.rating ?? 4.8).toFixed(1)}
                  </p>
                </div>

                <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff]/90 px-3.5 py-3">
                  <div className="flex items-center justify-between text-[#6e5d53]">
                    <span className="font-mono text-[10px] uppercase tracking-wider">
                      Clients
                    </span>
                    <Users className="h-3.5 w-3.5 text-[#2c1e16]" />
                  </div>
                  <p className="mt-1.5 font-mono text-base sm:text-lg font-bold text-[#14110f]">
                    {profile.clients_served ?? 250}+
                  </p>
                </div>
              </div>
            </div>

            {/* Right Hero Portrait Card */}
            <div className="flex flex-col items-center md:items-end">
              <label className="group relative flex h-36 w-36 md:h-44 md:w-full max-w-[240px] cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-[#2c1e16]/20 bg-[#ffffff] shadow-sm transition-colors hover:border-[#2c1e16]">
                {avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1 text-[#2c1e16]">
                    <span className="text-3xl font-semibold tracking-tight">
                      {getLawyerInitials(user.full_name)}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#6e5d53]">
                      Add Portrait
                    </span>
                  </div>
                )}

                <span className="absolute inset-x-2.5 bottom-2.5 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#ffffff]/95 px-2.5 py-1.5 text-[11px] font-medium text-[#14110f] shadow-sm backdrop-blur-sm transition-colors group-hover:bg-[#2c1e16] group-hover:text-[#ffffff] group-hover:border-[#2c1e16]">
                  <Camera className="h-3.5 w-3.5" />
                  <span>{uploadingAvatar ? "Uploading..." : "Update Photo"}</span>
                </span>

                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                  className="sr-only"
                  disabled={uploadingAvatar}
                  onChange={(e) =>
                    handleAvatarSelect(e.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>
          </div>
        </div>

        {/* 2. Desktop Two-Column Workspace Body (Left Overview Cards from Image 2 + Right Tabbed Cards from Image 3) */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] min-h-full">
            {/* Left Overview Rail (Image 2 Card List Style) */}
            <aside className="hidden lg:flex flex-col gap-2.5 border-r border-[#dfd7ca] bg-[#f2ede4]/45 p-5">
              <div className="mb-1 flex items-center justify-between px-1">
                <MicroLabel>PROFILE OVERVIEW</MicroLabel>
                <span className="font-mono text-[10px] text-[#6e5d53]">
                  Quick jump
                </span>
              </div>

              <button
                type="button"
                onClick={() => jumpToSection("basics", "about")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "basics" && focusTarget !== "fee" && focusTarget !== "location" && focusTarget !== "availability"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <PenLine className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#14110f]">
                      About
                    </span>
                    {bioMissing && (
                      <span className="h-1.5 w-1.5 rounded-full bg-[#991b1b]" />
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e5d53]">
                    {bio.trim() || "Write about your expertise..."}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>

              <button
                type="button"
                onClick={() => jumpToSection("basics", "fee")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "basics" && focusTarget === "fee"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <IndianRupee className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#14110f]">
                    Session Fee
                  </span>
                  <p className="mt-0.5 font-mono text-[11px] font-medium text-[#2c1e16]">
                    ₹{formatInr(sessionFeeInr)} / session
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>

              <button
                type="button"
                onClick={() => jumpToSection("basics", "location")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "basics" && focusTarget === "location"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#14110f]">
                      Location
                    </span>
                    {cityMissing && (
                      <span className="rounded bg-[#fef2f2] px-1.5 py-0.5 font-mono text-[9px] font-medium text-[#991b1b]">
                        Required
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e5d53]">
                    {officeCity.trim() || "Enter chamber / office city"}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>

              <button
                type="button"
                onClick={() => jumpToSection("basics", "availability")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "basics" && focusTarget === "availability"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <Calendar className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#14110f]">
                    Availability
                  </span>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e5d53]">
                    {formatDaysSummary(availabilityDays)} · {availabilitySlot}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>

              <button
                type="button"
                onClick={() => jumpToSection("practice")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "practice"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <Scale className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#14110f]">
                    Practice &amp; Courts
                  </span>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e5d53]">
                    {caseCategories.length} specializations · {courtLevels.length}{" "}
                    courts
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>

              <button
                type="button"
                onClick={() => jumpToSection("credentials")}
                className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                  section === "credentials"
                    ? "border-[#2c1e16] bg-[#ffffff] shadow-xs"
                    : "border-[#dfd7ca] bg-[#ffffff]/80 hover:bg-[#ffffff]"
                }`}
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2ede4] text-[#2c1e16]">
                  <GraduationCap className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-[#14110f]">
                    Education &amp; Bar ID
                  </span>
                  <p className="mt-0.5 truncate text-[11px] text-[#6e5d53]">
                    {education.trim() || `${languagesSpoken.length} languages · Verified`}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#6e5d53]" />
              </button>
            </aside>

            {/* Right Main Panel: Underline Tabs (Image 3 Style) + Stacked Editor Cards */}
            <div className="flex flex-col bg-[#faf8f5]">
              {/* Underline Navigation Strip */}
              <div className="flex items-center gap-6 border-b border-[#dfd7ca] bg-[#ffffff] px-5 sm:px-7">
                {(
                  [
                    { key: "basics", label: "About & Session" },
                    { key: "practice", label: "Practice & Courts" },
                    { key: "credentials", label: "Education & Bar ID" },
                  ] as const
                ).map((item) => {
                  const active = section === item.key;
                  const hasAttention =
                    item.key === "basics" && (bioMissing || cityMissing);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => jumpToSection(item.key)}
                      className={`relative py-3.5 text-xs sm:text-sm font-medium transition-colors ${
                        active
                          ? "text-[#14110f]"
                          : "text-[#6e5d53] hover:text-[#14110f]"
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {item.label}
                        {hasAttention && (
                          <span className="h-1.5 w-1.5 rounded-full bg-[#991b1b]" />
                        )}
                      </span>
                      {active && (
                        <span className="absolute inset-x-0 bottom-0 h-0.5 bg-[#2c1e16]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Section Body */}
              <div className="flex-1 p-5 sm:p-7 space-y-4">
                {section === "basics" && (
                  <>
                    {/* Card 1: About (with 0/500 counter inside) */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4">
                      <div className="mb-2.5 flex items-center gap-2 text-[#14110f]">
                        <PenLine className="h-4 w-4 text-[#2c1e16]" />
                        <label
                          htmlFor="modal-bio"
                          className="text-xs font-semibold"
                        >
                          About
                        </label>
                      </div>
                      <div className="relative rounded-lg border border-[#dfd7ca] bg-[#faf8f5] focus-within:border-[#2c1e16] focus-within:bg-[#ffffff] transition-colors">
                        <textarea
                          ref={bioRef}
                          id="modal-bio"
                          rows={3}
                          maxLength={500}
                          value={bio}
                          onChange={(e) => setBio(e.target.value)}
                          placeholder="Write about yourself, your expertise and specializations..."
                          className="w-full resize-none bg-transparent px-3.5 pt-3 pb-7 text-xs sm:text-sm leading-relaxed text-[#14110f] focus:outline-none"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-3 font-mono text-[10px] text-[#6e5d53]">
                          {bio.length}/500
                        </span>
                      </div>
                    </div>

                    {/* Row: Session Fee + Location */}
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      {/* Card 2: Session Fee */}
                      <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4">
                        <div className="mb-2.5 flex items-center gap-2 text-[#14110f]">
                          <Briefcase className="h-4 w-4 text-[#2c1e16]" />
                          <label
                            htmlFor="modal-fee"
                            className="text-xs font-semibold"
                          >
                            Session Fee
                          </label>
                        </div>
                        <div className="flex items-center rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-2 focus-within:border-[#2c1e16] focus-within:bg-[#ffffff] transition-colors">
                          <span className="font-mono text-sm font-semibold text-[#2c1e16]">
                            ₹
                          </span>
                          <input
                            ref={feeRef}
                            id="modal-fee"
                            type="number"
                            min={0}
                            max={500000}
                            value={sessionFeeInr}
                            onChange={(e) => setSessionFeeInr(e.target.value)}
                            className="w-full bg-transparent px-2.5 font-mono text-sm font-medium text-[#14110f] focus:outline-none"
                          />
                          <span className="shrink-0 font-mono text-[11px] text-[#6e5d53]">
                            /session
                          </span>
                        </div>
                      </div>

                      {/* Card 3: Location */}
                      <div
                        className={`rounded-xl border bg-[#ffffff] p-4 ${
                          cityMissing ? "border-[#991b1b]/40" : "border-[#dfd7ca]"
                        }`}
                      >
                        <div className="mb-2.5 flex items-center justify-between gap-2 text-[#14110f]">
                          <span className="inline-flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-[#2c1e16]" />
                            <label
                              htmlFor="modal-city"
                              className="text-xs font-semibold"
                            >
                              Location
                            </label>
                          </span>
                          {cityMissing && (
                            <span className="font-mono text-[10px] uppercase tracking-wider text-[#991b1b]">
                              Required
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-2 focus-within:border-[#2c1e16] focus-within:bg-[#ffffff] transition-colors">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-[#6e5d53]" />
                          <input
                            ref={cityRef}
                            id="modal-city"
                            type="text"
                            value={officeCity}
                            onChange={(e) => setOfficeCity(e.target.value)}
                            placeholder="Enter chamber / office city..."
                            className="w-full bg-transparent text-sm text-[#14110f] focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Card 4: Availability */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#14110f]">
                          <Clock className="h-4 w-4 text-[#2c1e16]" />
                          Availability
                        </span>
                        <span className="font-mono text-[11px] text-[#6e5d53]">
                          {formatDaysSummary(availabilityDays)}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {AVAILABILITY_DAYS.map((day) => {
                          const active = availabilityDays.includes(day);
                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() =>
                                toggleItem(
                                  day,
                                  availabilityDays,
                                  setAvailabilityDays
                                )
                              }
                              className={`min-w-[48px] flex-1 sm:flex-none rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                                active
                                  ? "border-[#2c1e16] bg-[#2c1e16] text-[#ffffff]"
                                  : "border-[#dfd7ca] bg-[#faf8f5] text-[#6e5d53] hover:bg-[#f2ede4]"
                              }`}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-2">
                        <Calendar className="h-4 w-4 shrink-0 text-[#6e5d53]" />
                        <select
                          id="modal-slot"
                          aria-label="Chamber Time Slot"
                          value={availabilitySlot}
                          onChange={(e) => setAvailabilitySlot(e.target.value)}
                          className="w-full bg-transparent text-xs sm:text-sm text-[#14110f] focus:outline-none"
                        >
                          {AVAILABILITY_SLOTS.map((slot) => (
                            <option key={slot} value={slot}>
                              {slot}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {section === "practice" && (
                  <>
                    {/* Case Categories Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3">
                      <MicroLabel>CASE CATEGORIES (SKILL TAGS)</MicroLabel>
                      <div className="flex flex-wrap gap-1.5">
                        {caseCategories.map((tag) => (
                          <span
                            key={tag}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2c1e16]/25 bg-[#f2ede4] px-2.5 py-1 text-xs font-medium text-[#2c1e16]"
                          >
                            {tag}
                            <button
                              type="button"
                              onClick={() =>
                                setCaseCategories(
                                  caseCategories.filter((c) => c !== tag)
                                )
                              }
                              aria-label={`Remove ${tag}`}
                              className="rounded-full p-0.5 hover:bg-[#2c1e16]/10"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={skillDraft}
                          onChange={(e) => setSkillDraft(e.target.value)}
                          onKeyDown={handleSkillKeyDown}
                          placeholder="Add specialization tag..."
                          className="flex-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs text-[#14110f] focus:border-[#2c1e16] focus:bg-[#ffffff] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addSkillTag()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#14110f] hover:bg-[#f2ede4]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {CASE_CATEGORIES.filter(
                          (c) => !caseCategories.includes(c)
                        ).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => addSkillTag(preset)}
                            className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-1 text-[11px] text-[#6e5d53] hover:bg-[#faf8f5]"
                          >
                            + {preset}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Preferred States Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-2.5">
                      <MicroLabel>PREFERRED STATES</MicroLabel>
                      <div className="flex flex-wrap gap-1.5">
                        {PREFERRED_STATE_OPTIONS.map((st) => {
                          const active = preferredStates.includes(st);
                          return (
                            <button
                              key={st}
                              type="button"
                              onClick={() =>
                                toggleItem(
                                  st,
                                  preferredStates,
                                  setPreferredStates
                                )
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs ${
                                active
                                  ? "border-[#2c1e16] bg-[#f2ede4] font-medium text-[#2c1e16]"
                                  : "border-[#dfd7ca] bg-[#faf8f5] text-[#6e5d53] hover:bg-[#ffffff]"
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Court Levels Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-2.5">
                      <MicroLabel>COURT LEVELS</MicroLabel>
                      <div className="flex flex-wrap gap-2">
                        {COURT_LEVEL_TIERS.map((tier) => {
                          const active = courtLevels.includes(tier);
                          return (
                            <button
                              key={tier}
                              type="button"
                              onClick={() =>
                                toggleItem(tier, courtLevels, setCourtLevels)
                              }
                              className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs ${
                                active
                                  ? "border-[#2c1e16] bg-[#f2ede4] font-medium text-[#2c1e16]"
                                  : "border-[#dfd7ca] bg-[#faf8f5] text-[#6e5d53] hover:bg-[#ffffff]"
                              }`}
                            >
                              {active && <Check className="h-3 w-3" />}
                              {tier}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </>
                )}

                {section === "credentials" && (
                  <>
                    {/* Education Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4">
                      <div className="mb-2.5 flex items-center gap-2 text-[#14110f]">
                        <GraduationCap className="h-4 w-4 text-[#2c1e16]" />
                        <label
                          htmlFor="modal-education"
                          className="text-xs font-semibold"
                        >
                          Education (Degree &amp; University)
                        </label>
                      </div>
                      <input
                        id="modal-education"
                        type="text"
                        value={education}
                        onChange={(e) => setEducation(e.target.value)}
                        placeholder="LL.B., Campus Law Centre, DU"
                        className="w-full rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3.5 py-2 text-sm text-[#14110f] focus:border-[#2c1e16] focus:bg-[#ffffff] focus:outline-none"
                      />
                    </div>

                    {/* Languages Spoken Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3">
                      <div className="flex items-center gap-2 text-[#14110f]">
                        <Languages className="h-4 w-4 text-[#2c1e16]" />
                        <MicroLabel>LANGUAGES SPOKEN</MicroLabel>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {languagesSpoken.map((lang) => (
                          <span
                            key={lang}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#2c1e16]/25 bg-[#f2ede4] px-2.5 py-1 text-xs font-medium text-[#2c1e16]"
                          >
                            {lang}
                            <button
                              type="button"
                              onClick={() =>
                                setLanguagesSpoken(
                                  languagesSpoken.filter((l) => l !== lang)
                                )
                              }
                              aria-label={`Remove ${lang}`}
                              className="rounded-full p-0.5 hover:bg-[#2c1e16]/10"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        ))}
                      </div>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={languageDraft}
                          onChange={(e) => setLanguageDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              addLanguageTag();
                            }
                          }}
                          placeholder="Add language..."
                          className="flex-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs text-[#14110f] focus:border-[#2c1e16] focus:bg-[#ffffff] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => addLanguageTag()}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#14110f] hover:bg-[#f2ede4]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {LANGUAGES_SPOKEN.filter(
                          (l) => !languagesSpoken.includes(l)
                        ).map((lang) => (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => addLanguageTag(lang)}
                            className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-1 text-[11px] text-[#6e5d53] hover:bg-[#faf8f5]"
                          >
                            + {lang}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Verified Read-Only Bar Credentials Card */}
                    <div className="rounded-xl border border-[#dfd7ca] bg-[#f2ede4]/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14110f]">
                          <Lock className="h-3.5 w-3.5 text-[#166534]" />
                          Verified Bar Credentials
                        </span>
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#6e5d53]">
                          Read-only
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2">
                          <span className="block font-mono text-[10px] uppercase text-[#6e5d53]">
                            State Bar Council
                          </span>
                          <span className="mt-0.5 block text-xs font-medium text-[#14110f]">
                            {profile.state_bar_council}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2">
                          <span className="block font-mono text-[10px] uppercase text-[#6e5d53]">
                            Bar Enrollment No.
                          </span>
                          <span className="mt-0.5 block font-mono text-xs font-medium text-[#14110f]">
                            {profile.bar_enrollment_number}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2">
                          <span className="block font-mono text-[10px] uppercase text-[#6e5d53]">
                            AIBE / COP No.
                          </span>
                          <span className="mt-0.5 block font-mono text-xs font-medium text-[#14110f]">
                            {profile.cop_number}
                          </span>
                        </div>
                        <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2">
                          <span className="block font-mono text-[10px] uppercase text-[#6e5d53]">
                            Year Enrolled
                          </span>
                          <span className="mt-0.5 block font-mono text-xs font-medium text-[#14110f]">
                            {profile.year_of_enrollment}
                          </span>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {error && (
                  <div className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#991b1b]">
                    {error}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Sticky Action Bar (Image 2 & 3 Style: Back + Save, plus Logout option) */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#dfd7ca] bg-[#ffffff] px-5 py-3.5 sm:px-7">
          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7ca] bg-[#faf8f5] px-3.5 py-2 text-xs font-medium text-[#6e5d53] transition-colors hover:border-[#991b1b]/30 hover:bg-[#fef2f2] hover:text-[#991b1b] disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{loggingOut ? "Signing out..." : "Log out"}</span>
          </button>

          <div className="flex items-center gap-3 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7ca] bg-[#ffffff] px-5 py-2.5 text-xs sm:text-sm font-medium text-[#14110f] transition-colors hover:bg-[#faf8f5]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-xl bg-[#2c1e16] px-6 py-2.5 text-xs sm:text-sm font-semibold text-[#ffffff] transition-colors hover:bg-[#261811] disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>{saving ? "Saving..." : "Save"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
