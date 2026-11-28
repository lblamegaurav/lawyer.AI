import { CheckCircle2, Clock, FileText, Lock, ShieldAlert } from "lucide-react";
import type { LawyerContext } from "@/lib/auth/lawyer-session";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function VerificationPendingDossier({ context }: { context: LawyerContext }) {
  const { user, profile, documents } = context;

  const steps = [
    {
      code: "STEP 01",
      title: "Identity, OTP & Credentials Filed",
      detail: `Submitted on ${new Date(profile.created_at).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })}`,
      state: "complete" as const,
    },
    {
      code: "STEP 02",
      title: "Registry Audit of Bar & Photo IDs",
      detail:
        profile.resubmission_count > 0
          ? `Resubmission #${profile.resubmission_count} queued for verifier review`
          : "Queued for manual verification against State Bar Council records",
      state: "current" as const,
    },
    {
      code: "STEP 03",
      title: "Verified Chamber Dashboard Activation",
      detail: "Unlocks Practice Profile, Jurisdictions, and Counsel Directory listing",
      state: "locked" as const,
    },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Locked Dashboard Navigation Strip */}
      <nav
        aria-label="Locked dashboard sections"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-4 py-3"
      >
        <div className="flex flex-wrap items-center gap-2">
          {["Chamber Overview", "Edit Profile & Jurisdictions", "Client Consultations"].map(
            (item) => (
              <span
                key={item}
                aria-disabled="true"
                className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs text-[#6e5d53]"
              >
                <Lock className="h-3 w-3" />
                {item}
              </span>
            )
          )}
        </div>
        <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#2c1e16]">
          DASHBOARD LOCKED UNTIL BAR VERIFICATION
        </span>
      </nav>

      {/* Main Archival Dossier */}
      <article className="rounded-xl border border-[#dfd7ca] bg-[#ffffff]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#dfd7ca] bg-[#faf8f5] px-6 py-5 sm:flex-row sm:items-center">
          <div>
            <MicroLabel>OFFICIAL ARCHIVAL DOSSIER · FILE REF {profile.id.slice(0, 8).toUpperCase()}</MicroLabel>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#14110f]">
              {user.full_name}
            </h1>
            <p className="mt-0.5 font-mono text-xs text-[#6e5d53]">
              {profile.bar_enrollment_number} · {profile.state_bar_council}
            </p>
          </div>
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <StatusBadge status="pending" />
            {profile.resubmission_count > 0 && (
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#2c1e16]">
                RESUBMISSION #{profile.resubmission_count} UNDER REVIEW
              </span>
            )}
          </div>
        </div>

        {/* Step-by-step Verification Tracker */}
        <div className="border-b border-[#dfd7ca] px-6 py-6">
          <MicroLabel>VERIFICATION WORKFLOW TRACKER</MicroLabel>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <div
                key={step.code}
                className={`rounded-lg border p-4 ${
                  step.state === "current"
                    ? "border-[#dfd7ca] bg-[#f2ede4]"
                    : step.state === "complete"
                    ? "border-[#a7f3d0] bg-[#ecfdf5]"
                    : "border-[#dfd7ca] bg-[#faf8f5]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6e5d53]">
                    {step.code}
                  </span>
                  {step.state === "complete" && (
                    <CheckCircle2 className="h-4 w-4 text-[#166534]" />
                  )}
                  {step.state === "current" && (
                    <Clock className="h-4 w-4 text-[#2c1e16]" />
                  )}
                  {step.state === "locked" && (
                    <Lock className="h-4 w-4 text-[#6e5d53]" />
                  )}
                </div>
                <div className="mt-2 text-sm font-semibold text-[#14110f]">
                  {step.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#6e5d53]">
                  {step.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Submitted Credentials Record */}
        <div className="grid grid-cols-1 divide-y divide-[#dfd7ca] md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="p-6 space-y-4">
            <MicroLabel>01 / SUBMITTED COUNSEL RECORD</MicroLabel>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">Full Name</dt>
                <dd className="text-right font-medium text-[#14110f]">{user.full_name}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">Registered Email</dt>
                <dd className="text-right font-mono text-xs text-[#14110f]">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">Mobile Number</dt>
                <dd className="text-right font-mono text-xs text-[#14110f]">
                  {user.mobile_number}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">State Bar Council</dt>
                <dd className="text-right font-medium text-[#14110f]">
                  {profile.state_bar_council}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">Bar Enrollment ID</dt>
                <dd className="text-right font-mono text-xs font-semibold text-[#14110f]">
                  {profile.bar_enrollment_number}
                </dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-[#f2ede4] pb-2">
                <dt className="text-xs text-[#6e5d53]">AIBE / COP Number</dt>
                <dd className="text-right font-mono text-xs text-[#14110f]">
                  {profile.cop_number}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-xs text-[#6e5d53]">Year of Enrollment</dt>
                <dd className="text-right font-mono text-xs text-[#14110f]">
                  {profile.year_of_enrollment}
                </dd>
              </div>
            </dl>
          </div>

          <div className="p-6 space-y-4">
            <MicroLabel>02 / SEALED DOCUMENT EVIDENCE</MicroLabel>
            <div className="space-y-3">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-3.5"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-[#2c1e16]" />
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#6e5d53]">
                        {doc.document_type === "bar_certificate"
                          ? "BAR COUNCIL ID / COP"
                          : "GOVERNMENT PHOTO ID"}
                      </div>
                      <div className="truncate text-xs font-medium text-[#14110f]">
                        {doc.original_filename}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-[#6e5d53]">
                        {doc.mime_type} · {formatBytes(doc.file_size_bytes)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-2 py-0.5 font-mono text-[10px] uppercase text-[#6e5d53]">
                    SEALED
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-lg border border-[#dfd7ca] bg-[#f2ede4] p-3.5 text-xs text-[#6e5d53]">
              <div className="flex items-center gap-1.5 font-medium text-[#2c1e16]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Private Document Storage
              </div>
              <p className="mt-1">
                Files stay encrypted and are opened only during verification.
              </p>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}
