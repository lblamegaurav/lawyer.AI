"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, FileCheck2, RefreshCw, Upload } from "lucide-react";
import type { LawyerContext } from "@/lib/auth/lawyer-session";
import { INDIAN_STATE_BAR_COUNCILS } from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_LIST = ["application/pdf", "image/jpeg", "image/png"];

export function VerificationRejectedForm({ context }: { context: LawyerContext }) {
  const router = useRouter();
  const { user, profile } = context;
  const currentYear = new Date().getFullYear();

  const [stateBarCouncil, setStateBarCouncil] = useState(profile.state_bar_council);
  const [barEnrollmentNumber, setBarEnrollmentNumber] = useState(
    profile.bar_enrollment_number
  );
  const [copNumber, setCopNumber] = useState(profile.cop_number);
  const [yearOfEnrollment, setYearOfEnrollment] = useState(
    String(profile.year_of_enrollment)
  );

  const [barDocument, setBarDocument] = useState<File | null>(null);
  const [govtIdDocument, setGovtIdDocument] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleFileChange(
    file: File | null,
    setter: (f: File | null) => void,
    label: string
  ) {
    setError(null);
    if (!file) {
      setter(null);
      return;
    }
    if (!ALLOWED_MIME_LIST.includes(file.type)) {
      setError(`${label} must be a PDF, JPG, or PNG file.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError(`${label} exceeds the 5 MB limit.`);
      return;
    }
    setter(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!barDocument && !govtIdDocument) {
      setError(
        "Upload at least one updated verification document (Bar ID/COP or Government Photo ID) to resubmit."
      );
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("stateBarCouncil", stateBarCouncil);
      formData.set("barEnrollmentNumber", barEnrollmentNumber.trim().toUpperCase());
      formData.set("copNumber", copNumber.trim().toUpperCase());
      formData.set("yearOfEnrollment", yearOfEnrollment);
      if (barDocument) formData.set("barDocument", barDocument);
      if (govtIdDocument) formData.set("govtIdDocument", govtIdDocument);

      const res = await fetch("/api/lawyer/resubmit", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Failed to resubmit verification documents.");
        return;
      }

      router.push(data.redirectTo || "/verification-pending");
      router.refresh();
    } catch {
      setError("Network error while resubmitting verification dossier.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Rejection Notice Banner */}
      <div className="rounded-[6px] border border-[#EAD5D2] bg-[#F9F1F0] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusBadge status="rejected" />
          <span className="font-mono text-[11px] uppercase tracking-[0.1em] text-[#8C3B32]">
            PRIOR SUBMISSIONS: {profile.resubmission_count + 1}
          </span>
        </div>

        <h1 className="mt-4 text-lg font-semibold text-[#18181B]">
          Verification Application Returned — Action Required
        </h1>

        <div className="mt-3 rounded-[4px] border border-[#EAD5D2] bg-[#FFFFFF] p-4">
          <div className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#8C3B32]">
            <AlertCircle className="h-3.5 w-3.5" />
            REGISTRAR REJECTION REASON
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#18181B]">
            {profile.rejection_reason ||
              "Submitted verification documents did not meet Bar Registry clarity or matching standards."}
          </p>
        </div>
      </div>

      {/* Secure Re-Upload & Resubmit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-6 space-y-6"
      >
        <div className="border-b border-[#E5E4E0] pb-4">
          <MicroLabel>DOCUMENT RE-UPLOAD & CREDENTIAL CORRECTION</MicroLabel>
          <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
            Advocate <span className="font-medium text-[#18181B]">{user.full_name}</span> —
            correct any mismatched Bar identifiers below and upload legible replacement
            files. Resubmitting returns your dossier to the verification queue.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label
              htmlFor="resubmit-council"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              State Bar Council
            </label>
            <select
              id="resubmit-council"
              value={stateBarCouncil}
              onChange={(e) => setStateBarCouncil(e.target.value)}
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B]"
            >
              {INDIAN_STATE_BAR_COUNCILS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="resubmit-bar"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Bar Enrollment Number
            </label>
            <input
              id="resubmit-bar"
              type="text"
              value={barEnrollmentNumber}
              onChange={(e) => setBarEnrollmentNumber(e.target.value.toUpperCase())}
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm uppercase text-[#18181B]"
            />
          </div>

          <div>
            <label
              htmlFor="resubmit-year"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Year of Enrollment
            </label>
            <input
              id="resubmit-year"
              type="number"
              min={1960}
              max={currentYear}
              value={yearOfEnrollment}
              onChange={(e) => setYearOfEnrollment(e.target.value)}
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm text-[#18181B]"
            />
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="resubmit-cop"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              AIBE / Certificate of Practice (COP) Number
            </label>
            <input
              id="resubmit-cop"
              type="text"
              value={copNumber}
              onChange={(e) => setCopNumber(e.target.value.toUpperCase())}
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm uppercase text-[#18181B]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col justify-between rounded-[4px] border border-dashed border-[#D5D3CD] bg-[#F9F8F6] p-4 hover:border-[#2B5B84]">
            <div>
              <MicroLabel>REPLACE BAR ID / COP</MicroLabel>
              <p className="mt-1 text-xs text-[#57534E]">PDF, JPG, or PNG · Max 5 MB</p>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#2B5B84]">
              {barDocument ? (
                <>
                  <FileCheck2 className="h-4 w-4 text-[#2D5A3C]" />
                  <span className="truncate text-[#2D5A3C]">{barDocument.name}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Upload replacement...</span>
                </>
              )}
            </div>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="sr-only"
              onChange={(e) =>
                handleFileChange(
                  e.target.files?.[0] ?? null,
                  setBarDocument,
                  "Bar Council Document"
                )
              }
            />
          </label>

          <label className="flex cursor-pointer flex-col justify-between rounded-[4px] border border-dashed border-[#D5D3CD] bg-[#F9F8F6] p-4 hover:border-[#2B5B84]">
            <div>
              <MicroLabel>REPLACE GOVERNMENT PHOTO ID</MicroLabel>
              <p className="mt-1 text-xs text-[#57534E]">PDF, JPG, or PNG · Max 5 MB</p>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#2B5B84]">
              {govtIdDocument ? (
                <>
                  <FileCheck2 className="h-4 w-4 text-[#2D5A3C]" />
                  <span className="truncate text-[#2D5A3C]">{govtIdDocument.name}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Upload replacement...</span>
                </>
              )}
            </div>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              className="sr-only"
              onChange={(e) =>
                handleFileChange(
                  e.target.files?.[0] ?? null,
                  setGovtIdDocument,
                  "Government Photo ID"
                )
              }
            />
          </label>
        </div>

        {error && (
          <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-4 py-3 text-xs text-[#8C3B32]">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2B5B84] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
        >
          <RefreshCw className="h-4 w-4" />
          {submitting ? "Uploading & Resubmitting..." : "Resubmit Dossier for Verification"}
        </button>
      </form>
    </div>
  );
}
