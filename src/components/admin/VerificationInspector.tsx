"use client";

import { useState } from "react";
import { AlertTriangle, Check, ShieldBan, ShieldCheck, X } from "lucide-react";
import { REJECTION_REASON_PRESETS } from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DocumentViewer } from "@/components/admin/DocumentViewer";
import type { VerificationStatus } from "@/lib/auth/lawyer-session";

export interface AdminLawyerRow {
  id: string;
  user_id: string;
  state_bar_council: string;
  bar_enrollment_number: string;
  cop_number: string;
  year_of_enrollment: number;
  verification_status: VerificationStatus;
  resubmission_count: number;
  rejection_reason: string | null;
  suspension_reason: string | null;
  verified_at: string | null;
  created_at: string;
  resubmitted_at: string | null;
  users: {
    id: string;
    full_name: string;
    email: string;
    mobile_number: string;
    email_verified: boolean;
    mobile_verified: boolean;
    created_at: string;
  };
  auditLogs: Array<{
    id: string;
    action: string;
    reason: string | null;
    admin_identifier: string;
    created_at: string;
  }>;
}

export function VerificationInspector({
  lawyer,
  onClose,
  onActionCompleted,
}: {
  lawyer: AdminLawyerRow;
  onClose: () => void;
  onActionCompleted: (notice: string) => void;
}) {
  const [checkName, setCheckName] = useState(false);
  const [checkBar, setCheckBar] = useState(false);
  const [checkPhoto, setCheckPhoto] = useState(false);

  const [mode, setMode] = useState<"inspect" | "reject" | "suspend" | "reinstate">(
    "inspect"
  );
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const allChecked = checkName && checkBar && checkPhoto;

  async function handleApprove() {
    if (!allChecked) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/lawyers/${lawyer.id}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          checklist: {
            fullNameMatchesDocs: true,
            barCredentialsVerified: true,
            photoMatchesApplicant: true,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Approval failed.");
        return;
      }

      const hookNotes =
        data.notification?.warnings?.length > 0
          ? ` (Notification warning: ${data.notification.warnings.join("; ")})`
          : "";
      onActionCompleted(
        `Approved ${lawyer.users.full_name} (${lawyer.bar_enrollment_number}).${hookNotes}`
      );
    } catch {
      setError("Network error executing approval.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleReject() {
    setError(null);
    if (reason.trim().length < 10) {
      setError("Enter or select a rejection reason of at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/lawyers/${lawyer.id}/reject`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Rejection failed.");
        return;
      }
      onActionCompleted(
        `Rejected ${lawyer.users.full_name} (${lawyer.bar_enrollment_number}).`
      );
    } catch {
      setError("Network error recording rejection.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSuspendOrReinstate(action: "suspend" | "reinstate") {
    setError(null);
    if (reason.trim().length < 10) {
      setError("Provide an audit reason of at least 10 characters.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch(`/api/admin/lawyers/${lawyer.id}/suspend`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, reason: reason.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Status update failed.");
        return;
      }
      onActionCompleted(
        `${action === "suspend" ? "Suspended" : "Reinstated"} ${lawyer.users.full_name}.`
      );
    } catch {
      setError("Network error updating account status.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <aside className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] flex flex-col">
      {/* Drawer Header */}
      <div className="flex items-start justify-between gap-4 border-b border-[#E5E4E0] bg-[#F9F8F6] px-5 py-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <MicroLabel>VERIFICATION INSPECTOR</MicroLabel>
            {lawyer.resubmission_count > 0 && (
              <span className="rounded-[4px] border border-[#2B5B84]/30 bg-[#EFF4F8] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2B5B84]">
                RESUBMISSION #{lawyer.resubmission_count}
              </span>
            )}
          </div>
          <h2 className="mt-1 truncate text-lg font-semibold text-[#18181B]">
            {lawyer.users.full_name}
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-medium text-[#18181B]">
              {lawyer.bar_enrollment_number}
            </span>
            <StatusBadge status={lawyer.verification_status} />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F9F8F6]"
          aria-label="Close inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="p-5 space-y-5 overflow-y-auto">
        {/* Submitted Registration Metadata */}
        <div className="grid grid-cols-1 gap-3 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4 sm:grid-cols-2">
          <div>
            <MicroLabel>EMAIL ADDRESS</MicroLabel>
            <div className="mt-0.5 font-mono text-xs text-[#18181B]">
              {lawyer.users.email}
            </div>
          </div>
          <div>
            <MicroLabel>MOBILE NUMBER</MicroLabel>
            <div className="mt-0.5 font-mono text-xs text-[#18181B]">
              {lawyer.users.mobile_number}
            </div>
          </div>
          <div>
            <MicroLabel>STATE BAR COUNCIL</MicroLabel>
            <div className="mt-0.5 text-xs font-medium text-[#18181B]">
              {lawyer.state_bar_council}
            </div>
          </div>
          <div>
            <MicroLabel>AIBE / COP & ENROLLMENT YEAR</MicroLabel>
            <div className="mt-0.5 font-mono text-xs text-[#18181B]">
              {lawyer.cop_number} · {lawyer.year_of_enrollment}
            </div>
          </div>
        </div>

        {/* Prior Rejection / Audit History */}
        {lawyer.auditLogs.length > 0 && (
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-3.5 space-y-2">
            <MicroLabel>PRIOR AUDIT TRAIL</MicroLabel>
            <div className="space-y-2 max-h-32 overflow-y-auto">
              {lawyer.auditLogs.map((log) => (
                <div
                  key={log.id}
                  className="border-l-2 border-[#E5E4E0] pl-3 text-xs text-[#57534E]"
                >
                  <div className="font-mono text-[10px] uppercase text-[#18181B]">
                    {log.action} ·{" "}
                    {new Date(log.created_at).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </div>
                  {log.reason && <div className="mt-0.5 text-[#18181B]">{log.reason}</div>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Inline Document Viewer */}
        <DocumentViewer profileId={lawyer.id} />

        {/* Mandatory Admin Checklist + Actions */}
        {(lawyer.verification_status === "pending" ||
          lawyer.verification_status === "rejected") && (
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4 space-y-4">
            <MicroLabel>MANDATORY VERIFICATION CHECKLIST</MicroLabel>

            <div className="space-y-2.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2.5 text-[#18181B]">
                <input
                  type="checkbox"
                  checked={checkName}
                  onChange={(e) => setCheckName(e.target.checked)}
                  className="h-4 w-4 rounded-[2px] accent-[#2B5B84]"
                />
                <span>Full Name matches Govt ID &amp; Bar Certificate</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-[#18181B]">
                <input
                  type="checkbox"
                  checked={checkBar}
                  onChange={(e) => setCheckBar(e.target.checked)}
                  className="h-4 w-4 rounded-[2px] accent-[#2B5B84]"
                />
                <span>Bar Enrollment Number &amp; State Bar Council verified</span>
              </label>
              <label className="flex cursor-pointer items-center gap-2.5 text-[#18181B]">
                <input
                  type="checkbox"
                  checked={checkPhoto}
                  onChange={(e) => setCheckPhoto(e.target.checked)}
                  className="h-4 w-4 rounded-[2px] accent-[#2B5B84]"
                />
                <span>Photo on ID matches applicant</span>
              </label>
            </div>

            {mode === "reject" ? (
              <div className="space-y-3 border-t border-[#E5E4E0] pt-3">
                <MicroLabel className="text-[#8C3B32]">
                  SELECT OR ENTER REJECTION REASON
                </MicroLabel>
                <div className="flex flex-wrap gap-1.5">
                  {REJECTION_REASON_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setReason(preset)}
                      className={`rounded-[4px] border px-2 py-1 text-[11px] text-left ${
                        reason === preset
                          ? "border-[#8C3B32] bg-[#F9F1F0] text-[#8C3B32]"
                          : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter exact rejection reason shown to applicant..."
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-2.5 text-xs text-[#18181B]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handleReject}
                    className="rounded-[4px] bg-[#8C3B32] px-3.5 py-2 text-xs font-medium text-[#FFFFFF] disabled:opacity-50"
                  >
                    {submitting ? "Rejecting..." : "Confirm Rejection & Notify"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("inspect");
                      setError(null);
                    }}
                    className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#57534E]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3 border-t border-[#E5E4E0] pt-3">
                <button
                  type="button"
                  disabled={!allChecked || submitting}
                  onClick={handleApprove}
                  className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-4 py-2 text-xs font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-3.5 w-3.5" />
                  {submitting ? "Approving..." : "Approve Lawyer"}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setMode("reject");
                    setReason("");
                    setError(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#8C3B32] bg-[#FFFFFF] px-4 py-2 text-xs font-medium text-[#8C3B32] hover:bg-[#F9F1F0]"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Reject Application
                </button>
              </div>
            )}
          </div>
        )}

        {/* Active Lawyer Revoke / Suspend Action */}
        {lawyer.verification_status === "active" && (
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4 space-y-3">
            {mode === "suspend" ? (
              <>
                <MicroLabel className="text-[#8C3B32]">
                  REVOKE / SUSPEND VERIFIED COUNSEL ACCESS
                </MicroLabel>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Required compliance / disciplinary reason for suspension..."
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-2.5 text-xs text-[#18181B]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSuspendOrReinstate("suspend")}
                    className="rounded-[4px] bg-[#8C3B32] px-3.5 py-2 text-xs font-medium text-[#FFFFFF]"
                  >
                    {submitting ? "Suspending..." : "Confirm Suspension"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("inspect")}
                    className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#57534E]"
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <MicroLabel>COMPLIANCE ENFORCEMENT</MicroLabel>
                  <p className="mt-0.5 text-xs text-[#57534E]">
                    Revoke active dashboard privileges with mandatory audit trail.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode("suspend");
                    setReason("");
                    setError(null);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[#8C3B32] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#8C3B32] hover:bg-[#F9F1F0]"
                >
                  <ShieldBan className="h-3.5 w-3.5" />
                  Revoke / Suspend
                </button>
              </div>
            )}
          </div>
        )}

        {/* Suspended Lawyer Reinstate Action */}
        {lawyer.verification_status === "suspended" && (
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4 space-y-3">
            {mode === "reinstate" ? (
              <>
                <MicroLabel className="text-[#2D5A3C]">
                  REINSTATE VERIFIED COUNSEL ACCESS
                </MicroLabel>
                <textarea
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Enter compliance clearance reason for reinstatement..."
                  className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-2.5 text-xs text-[#18181B]"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleSuspendOrReinstate("reinstate")}
                    className="rounded-[4px] bg-[#2B5B84] px-3.5 py-2 text-xs font-medium text-[#FFFFFF]"
                  >
                    {submitting ? "Reinstating..." : "Confirm Reinstatement"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode("inspect")}
                    className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs text-[#57534E]"
                  >
                    Cancel
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3">
                <div className="text-xs text-[#18181B]">
                  <MicroLabel>SUSPENSION REASON</MicroLabel>
                  <p className="mt-1">{lawyer.suspension_reason}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMode("reinstate");
                    setReason("");
                    setError(null);
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Reinstate
                </button>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs text-[#8C3B32]">
            {error}
          </div>
        )}
      </div>
    </aside>
  );
}
