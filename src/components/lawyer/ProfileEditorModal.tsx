"use client";

import { useState, type KeyboardEvent } from "react";
import { Camera, Check, Lock, Plus, X } from "lucide-react";
import type { LawyerContext, LawyerProfileRecord } from "@/lib/auth/lawyer-session";
import {
  AVAILABILITY_DAYS,
  AVAILABILITY_SLOTS,
  CASE_CATEGORIES,
  COURT_LEVEL_TIERS,
  LANGUAGES_SPOKEN,
  PREFERRED_STATE_OPTIONS,
} from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";

type ModalTab = "practice" | "availability" | "credentials";

function getInitials(name: string): string {
  const parts = name
    .replace(/^adv\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "AD";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  const { user, profile } = context;
  const currentYear = new Date().getFullYear();
  const yearsExperience = Math.max(0, currentYear - profile.year_of_enrollment);

  const [tab, setTab] = useState<ModalTab>("practice");

  // Practice & Bio
  const [bio, setBio] = useState((profile.bio ?? "").slice(0, 500));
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

  // Availability & Fee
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

  // Credentials
  const [education, setEducation] = useState(profile.education ?? "");
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(
    profile.languages_spoken.length > 0
      ? profile.languages_spoken
      : ["English", "Hindi"]
  );
  const [languageDraft, setLanguageDraft] = useState("");

  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const displayName = /^adv\.?\s/i.test(user.full_name)
    ? user.full_name
    : `Adv. ${user.full_name}`;

  function toggleItem(value: string, list: string[], setter: (v: string[]) => void) {
    setter(
      list.includes(value) ? list.filter((i) => i !== value) : [...list, value]
    );
  }

  function addSkillTag(raw?: string) {
    const val = (raw ?? skillDraft).trim();
    if (!val || caseCategories.includes(val) || caseCategories.length >= 15) return;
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
    if (!val || languagesSpoken.includes(val) || languagesSpoken.length >= 15) return;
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

  async function handleSave() {
    setError(null);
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Edit Verified Profile"
        className="w-full max-w-2xl rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Header Strip (Read-Only Verified Credentials & Stats + Photo Uploader) */}
        <div className="border-b border-[#E5E4E0] bg-[#F9F8F6] p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <label className="relative flex h-16 w-16 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-[#E5E4E0] bg-[#FFFFFF] text-sm font-semibold text-[#2B5B84] group">
                {avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={avatarUrl}
                    alt={displayName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>{getInitials(user.full_name)}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-[#18181B]/45 text-[#FFFFFF] opacity-0 transition-opacity group-hover:opacity-100">
                  <Camera className="h-4 w-4" />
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

              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="truncate text-base font-semibold text-[#18181B]">
                    {displayName}
                  </h2>
                  <Lock className="h-3.5 w-3.5 shrink-0 text-[#2D5A3C]" />
                </div>
                <p className="truncate text-xs text-[#57534E]">
                  {profile.state_bar_council}
                </p>
                <p className="mt-0.5 font-mono text-[11px] font-medium text-[#18181B]">
                  {profile.bar_enrollment_number}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F9F8F6]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Read-only System Stats */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#18181B]">
              ★ {Number(profile.rating ?? 4.8).toFixed(1)} Rating
            </span>
            <span className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#18181B]">
              {yearsExperience} Yrs Experience
            </span>
            <span className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2.5 py-1 font-mono text-[11px] text-[#18181B]">
              {profile.clients_served ?? 250}+ Clients
            </span>
            {uploadingAvatar && (
              <span className="font-mono text-[10px] uppercase text-[#2B5B84]">
                UPLOADING PHOTO...
              </span>
            )}
          </div>
        </div>

        {/* 2. Segmented Modal Tabs */}
        <div className="grid grid-cols-3 border-b border-[#E5E4E0] bg-[#FFFFFF]">
          {(
            [
              { key: "practice", label: "Practice & Bio" },
              { key: "availability", label: "Availability & Fee" },
              { key: "credentials", label: "Credentials" },
            ] as const
          ).map((item, idx) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-4 py-3 text-xs font-medium transition-colors ${
                idx > 0 ? "border-l border-[#E5E4E0]" : ""
              } ${
                tab === item.key
                  ? "border-b-2 border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                  : "text-[#57534E] hover:bg-[#F9F8F6]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {tab === "practice" && (
            <>
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="modal-bio"
                    className="text-xs font-medium text-[#18181B]"
                  >
                    About / Bio
                  </label>
                  <span className="font-mono text-[10px] text-[#57534E]">
                    {bio.length}/500
                  </span>
                </div>
                <textarea
                  id="modal-bio"
                  rows={3}
                  maxLength={500}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Concise summary of courtroom practice and counsel focus..."
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs leading-relaxed text-[#18181B]"
                />
              </div>

              {/* LinkedIn-Style Skill Tags */}
              <div className="space-y-2.5">
                <MicroLabel>CASE CATEGORIES (SKILL TAGS)</MicroLabel>
                <div className="flex flex-wrap gap-1.5">
                  {caseCategories.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#2B5B84]/30 bg-[#EFF4F8] px-2.5 py-1 text-xs font-medium text-[#2B5B84]"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setCaseCategories(caseCategories.filter((c) => c !== tag))
                        }
                        aria-label={`Remove ${tag}`}
                        className="rounded-full p-0.5 hover:bg-[#2B5B84]/10"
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
                    placeholder="Add skill tag..."
                    className="flex-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
                  />
                  <button
                    type="button"
                    onClick={() => addSkillTag()}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#EFF4F8]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {CASE_CATEGORIES.filter((c) => !caseCategories.includes(c)).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => addSkillTag(preset)}
                        className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F9F8F6]"
                      >
                        + {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <MicroLabel>PREFERRED STATES</MicroLabel>
                <div className="flex flex-wrap gap-1.5">
                  {PREFERRED_STATE_OPTIONS.map((st) => {
                    const active = preferredStates.includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          toggleItem(st, preferredStates, setPreferredStates)
                        }
                        className={`inline-flex items-center gap-1 rounded-[4px] border px-2.5 py-1 text-xs ${
                          active
                            ? "border-[#2B5B84] bg-[#EFF4F8] font-medium text-[#2B5B84]"
                            : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                        }`}
                      >
                        {active && <Check className="h-3 w-3" />}
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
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
                        className={`inline-flex items-center gap-1 rounded-[4px] border px-3 py-1.5 text-xs ${
                          active
                            ? "border-[#2B5B84] bg-[#EFF4F8] font-medium text-[#2B5B84]"
                            : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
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

          {tab === "availability" && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="modal-fee"
                    className="mb-1.5 block text-xs font-medium text-[#18181B]"
                  >
                    Session Fee (₹ / session)
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-2 font-mono text-xs text-[#57534E]">
                      ₹
                    </span>
                    <input
                      id="modal-fee"
                      type="number"
                      min={0}
                      max={500000}
                      value={sessionFeeInr}
                      onChange={(e) => setSessionFeeInr(e.target.value)}
                      className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-2 pl-7 pr-3 font-mono text-sm text-[#18181B]"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="modal-city"
                    className="mb-1.5 block text-xs font-medium text-[#18181B]"
                  >
                    Primary Location / Chamber City
                  </label>
                  <input
                    id="modal-city"
                    type="text"
                    value={officeCity}
                    onChange={(e) => setOfficeCity(e.target.value)}
                    placeholder="Greater Noida, UP"
                    className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B]"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <MicroLabel>AVAILABILITY DAYS</MicroLabel>
                <div className="flex flex-wrap gap-2">
                  {AVAILABILITY_DAYS.map((day) => {
                    const active = availabilityDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() =>
                          toggleItem(day, availabilityDays, setAvailabilityDays)
                        }
                        className={`w-12 rounded-[4px] border py-1.5 font-mono text-xs font-medium transition-colors ${
                          active
                            ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                            : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="modal-slot"
                  className="mb-1.5 block text-xs font-medium text-[#18181B]"
                >
                  Chamber Time Slot
                </label>
                <select
                  id="modal-slot"
                  value={availabilitySlot}
                  onChange={(e) => setAvailabilitySlot(e.target.value)}
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B]"
                >
                  {AVAILABILITY_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {tab === "credentials" && (
            <div className="space-y-5">
              <div>
                <label
                  htmlFor="modal-education"
                  className="mb-1.5 block text-xs font-medium text-[#18181B]"
                >
                  Education (Degree &amp; University)
                </label>
                <input
                  id="modal-education"
                  type="text"
                  value={education}
                  onChange={(e) => setEducation(e.target.value)}
                  placeholder="LL.B., Campus Law Centre, DU"
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B]"
                />
              </div>

              <div className="space-y-2.5">
                <MicroLabel>LANGUAGES SPOKEN</MicroLabel>
                <div className="flex flex-wrap gap-1.5">
                  {languagesSpoken.map((lang) => (
                    <span
                      key={lang}
                      className="inline-flex items-center gap-1 rounded-[4px] border border-[#2B5B84]/30 bg-[#EFF4F8] px-2.5 py-1 text-xs font-medium text-[#2B5B84]"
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
                        className="rounded-full p-0.5 hover:bg-[#2B5B84]/10"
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
                    className="flex-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
                  />
                  <button
                    type="button"
                    onClick={() => addLanguageTag()}
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-3 py-1.5 text-xs font-medium text-[#18181B]"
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
                      className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F9F8F6]"
                    >
                      + {lang}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs text-[#8C3B32]">
              {error}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-end gap-3 border-t border-[#E5E4E0] bg-[#F9F8F6] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#18181B] hover:bg-[#F9F8F6]"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="rounded-[4px] bg-[#2B5B84] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
