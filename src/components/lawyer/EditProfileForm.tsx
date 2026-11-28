"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Check, Lock, Save, ShieldCheck } from "lucide-react";
import type { JurisdictionPair, LawyerContext } from "@/lib/auth/lawyer-session";
import {
  CASE_CATEGORIES,
  CONSULTATION_MODES,
  COURT_LEVEL_TIERS,
  INDIAN_STATES_AND_COURTS,
  LANGUAGES_SPOKEN,
} from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";

export function EditProfileForm({ context }: { context: LawyerContext }) {
  const { user, profile } = context;
  const currentYear = new Date().getFullYear();
  const yearsOfExperience = Math.max(0, currentYear - profile.year_of_enrollment);

  const [preferredStates, setPreferredStates] = useState<string[]>(
    profile.preferred_states ?? []
  );
  const [preferredJurisdictions, setPreferredJurisdictions] = useState<
    JurisdictionPair[]
  >(profile.preferred_jurisdictions ?? []);
  const [courtLevels, setCourtLevels] = useState<string[]>(
    profile.court_levels ?? []
  );
  const [caseCategories, setCaseCategories] = useState<string[]>(
    profile.case_categories ?? []
  );
  const [consultationMode, setConsultationMode] = useState<
    "in_person" | "video" | "both"
  >(profile.consultation_mode ?? "both");
  const [languagesSpoken, setLanguagesSpoken] = useState<string[]>(
    profile.languages_spoken ?? ["English", "Hindi"]
  );
  const [officeCity, setOfficeCity] = useState(profile.office_city ?? "");
  const [bio, setBio] = useState(profile.bio ?? "");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const availableCourtGroups = useMemo(() => {
    if (preferredStates.length === 0) return [];
    return INDIAN_STATES_AND_COURTS.filter((item) =>
      preferredStates.includes(item.state)
    );
  }, [preferredStates]);

  function toggleState(state: string) {
    setSavedNotice(null);
    setPreferredStates((prev) => {
      if (prev.includes(state)) {
        const next = prev.filter((s) => s !== state);
        setPreferredJurisdictions((curr) => curr.filter((j) => j.state !== state));
        return next;
      }
      return [...prev, state];
    });
  }

  function toggleCourt(state: string, court: string) {
    setSavedNotice(null);
    setPreferredJurisdictions((prev) => {
      const exists = prev.some((j) => j.state === state && j.court === court);
      if (exists) {
        return prev.filter((j) => !(j.state === state && j.court === court));
      }
      return [...prev, { state, court }];
    });
  }

  function toggleArrayItem(
    value: string,
    current: string[],
    setter: (next: string[]) => void
  ) {
    setSavedNotice(null);
    setter(
      current.includes(value)
        ? current.filter((item) => item !== value)
        : [...current, value]
    );
  }

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSavedNotice(null);
    setSaving(true);

    try {
      const res = await fetch("/api/lawyer/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferredStates,
          preferredJurisdictions,
          courtLevels,
          caseCategories,
          consultationMode,
          languagesSpoken,
          officeCity: officeCity.trim(),
          bio: bio.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to update practice profile.");
        return;
      }

      setSavedNotice("Practice preferences saved to your verified counsel profile.");
    } catch {
      setError("Network error while saving practice preferences.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-8">
      {/* LOCKED VERIFIED IDENTITY HEADER (READ-ONLY) */}
      <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="flex flex-col justify-between gap-3 border-b border-[#E5E4E0] bg-[#F9F8F6] px-6 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#2D5A3C]" />
            <MicroLabel>LOCKED VERIFIED IDENTITY · NON-EDITABLE POST-APPROVAL</MicroLabel>
          </div>
          <StatusBadge status={profile.verification_status} />
        </div>

        <div className="grid grid-cols-1 gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5">
            <MicroLabel>ADVOCATE FULL NAME</MicroLabel>
            <div className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-[#18181B]">
              <span>{user.full_name}</span>
              <ShieldCheck className="h-4 w-4 shrink-0 text-[#2D5A3C]" />
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5">
            <MicroLabel>STATE BAR COUNCIL</MicroLabel>
            <div className="mt-1.5 text-sm font-medium text-[#18181B]">
              {profile.state_bar_council}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5">
            <MicroLabel>BAR ENROLLMENT NUMBER</MicroLabel>
            <div className="mt-1.5 font-mono text-sm font-semibold text-[#18181B]">
              {profile.bar_enrollment_number}
            </div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5">
            <MicroLabel>AIBE / COP & EXPERIENCE</MicroLabel>
            <div className="mt-1.5 font-mono text-xs text-[#18181B]">
              {profile.cop_number}
            </div>
            <div className="mt-0.5 text-xs text-[#57534E]">
              Enrolled {profile.year_of_enrollment} ·{" "}
              <span className="font-medium text-[#18181B]">
                {yearsOfExperience} {yearsOfExperience === 1 ? "year" : "years"} practice
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* EDITABLE PRACTICE PREFERENCES */}
      <form
        onSubmit={handleSave}
        className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] divide-y divide-[#E5E4E0]"
      >
        {/* 01 / Preferred States & Specific Courts */}
        <section className="p-6 space-y-5">
          <div>
            <MicroLabel>01 / PREFERRED STATES & JURISDICTIONS</MicroLabel>
            <p className="mt-1 text-xs text-[#57534E]">
              Select your active practice states, then choose the High Courts and District
              Courts where you regularly enter appearances.
            </p>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-[#18181B]">Practice States</div>
            <div className="flex flex-wrap gap-2">
              {INDIAN_STATES_AND_COURTS.map((item) => {
                const selected = preferredStates.includes(item.state);
                return (
                  <button
                    key={item.state}
                    type="button"
                    onClick={() => toggleState(item.state)}
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                        : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {item.state}
                  </button>
                );
              })}
            </div>
          </div>

          {availableCourtGroups.length > 0 && (
            <div className="space-y-4 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4">
              <MicroLabel>SPECIFIC COURTS IN SELECTED STATES</MicroLabel>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {availableCourtGroups.map((group) => (
                  <div
                    key={group.state}
                    className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-3.5"
                  >
                    <div className="mb-2 border-b border-[#F2F1ED] pb-1.5 text-xs font-semibold text-[#18181B]">
                      {group.state}
                    </div>
                    <div className="space-y-1.5">
                      {group.courts.map((court) => {
                        const checked = preferredJurisdictions.some(
                          (j) => j.state === group.state && j.court === court
                        );
                        return (
                          <label
                            key={court}
                            className="flex cursor-pointer items-center gap-2 text-xs text-[#18181B]"
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCourt(group.state, court)}
                              className="h-3.5 w-3.5 rounded-[2px] border-[#E5E4E0] accent-[#2B5B84]"
                            />
                            <span>{court}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* 02 / Court Level & Case Categories */}
        <section className="p-6 space-y-6">
          <div>
            <MicroLabel>02 / COURT LEVEL & EXPERIENCE TIER</MicroLabel>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {COURT_LEVEL_TIERS.map((tier) => {
                const checked = courtLevels.includes(tier);
                return (
                  <label
                    key={tier}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-[4px] border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                      checked
                        ? "border-[#2B5B84] bg-[#EFF4F8] text-[#18181B]"
                        : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        toggleArrayItem(tier, courtLevels, setCourtLevels)
                      }
                      className="h-4 w-4 rounded-[2px] accent-[#2B5B84]"
                    />
                    {tier}
                  </label>
                );
              })}
            </div>
          </div>

          <div>
            <MicroLabel>03 / CASE CATEGORIES</MicroLabel>
            <div className="mt-3 flex flex-wrap gap-2">
              {CASE_CATEGORIES.map((category) => {
                const selected = caseCategories.includes(category);
                return (
                  <button
                    key={category}
                    type="button"
                    onClick={() =>
                      toggleArrayItem(category, caseCategories, setCaseCategories)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                        : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                    }`}
                  >
                    {selected && <Check className="h-3 w-3" />}
                    {category}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 04 / Practice Details */}
        <section className="p-6 space-y-5">
          <MicroLabel>04 / PRACTICE DETAILS & CHAMBER BIO</MicroLabel>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-3.5 py-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                YEARS OF EXPERIENCE (AUTO)
              </div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#18181B]">
                {yearsOfExperience} Years (Since {profile.year_of_enrollment})
              </div>
            </div>

            <div>
              <label
                htmlFor="profile-mode"
                className="mb-1.5 block text-xs font-medium text-[#18181B]"
              >
                Consultation Mode
              </label>
              <select
                id="profile-mode"
                value={consultationMode}
                onChange={(e) =>
                  setConsultationMode(
                    e.target.value as "in_person" | "video" | "both"
                  )
                }
                className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B]"
              >
                {CONSULTATION_MODES.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="profile-city"
                className="mb-1.5 block text-xs font-medium text-[#18181B]"
              >
                Primary Office City
              </label>
              <input
                id="profile-city"
                type="text"
                value={officeCity}
                onChange={(e) => setOfficeCity(e.target.value)}
                placeholder="e.g., New Delhi"
                required
                className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B]"
              />
            </div>
          </div>

          <div>
            <div className="mb-2 text-xs font-medium text-[#18181B]">
              Languages Spoken
            </div>
            <div className="flex flex-wrap gap-2">
              {LANGUAGES_SPOKEN.map((lang) => {
                const selected = languagesSpoken.includes(lang);
                return (
                  <button
                    key={lang}
                    type="button"
                    onClick={() =>
                      toggleArrayItem(lang, languagesSpoken, setLanguagesSpoken)
                    }
                    className={`rounded-[4px] border px-2.5 py-1 text-xs transition-colors ${
                      selected
                        ? "border-[#2B5B84] bg-[#EFF4F8] font-medium text-[#2B5B84]"
                        : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                    }`}
                  >
                    {lang}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="profile-bio"
                className="text-xs font-medium text-[#18181B]"
              >
                Professional Bio
              </label>
              <span className="font-mono text-[10px] text-[#57534E]">
                {bio.length} / 2000
              </span>
            </div>
            <textarea
              id="profile-bio"
              rows={5}
              maxLength={2000}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summarize your chamber practice, notable appellate or trial experience, and areas of counsel..."
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm leading-relaxed text-[#18181B]"
            />
          </div>
        </section>

        <div className="flex flex-col gap-3 bg-[#F9F8F6] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-h-[20px]">
            {error && <p className="text-xs text-[#8C3B32]">{error}</p>}
            {savedNotice && (
              <p className="text-xs font-medium text-[#2D5A3C]">{savedNotice}</p>
            )}
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-[4px] bg-[#2B5B84] px-5 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving Preferences..." : "Save Practice Preferences"}
          </button>
        </div>
      </form>
    </div>
  );
}
