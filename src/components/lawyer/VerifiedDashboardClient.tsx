"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut, Scale } from "lucide-react";
import type {
  CaseShowcaseRecord,
  LawyerContext,
  LawyerProfileRecord,
} from "@/lib/auth/lawyer-session";
import { CaseLedger } from "@/components/lawyer/CaseLedger";
import { ProfileEditorModal } from "@/components/lawyer/ProfileEditorModal";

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

export function VerifiedDashboardClient({
  initialContext,
  initialCases,
  initialOpenProfile = false,
}: {
  initialContext: LawyerContext;
  initialCases: CaseShowcaseRecord[];
  initialOpenProfile?: boolean;
}) {
  const router = useRouter();

  const [context, setContext] = useState<LawyerContext>(initialContext);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialContext.profile.avatar_storage_path ? "/api/lawyer/avatar" : null
  );
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [modalOpen, setModalOpen] = useState(initialOpenProfile);
  const [toast, setToast] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3500);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      {/* Minimalist Verified Top Navigation Bar */}
      <header className="border-b border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] text-[#2B5B84]">
              <Scale className="h-4 w-4" strokeWidth={1.75} />
            </div>
            <span className="text-sm font-semibold tracking-tight text-[#18181B]">
              LexVerify
            </span>
            <span className="inline-flex items-center rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#2D5A3C]">
              VERIFIED ADVOCATE
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              title="Sign Out"
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:bg-[#F9F8F6] hover:text-[#18181B] disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {signingOut ? "Signing out..." : "Sign Out"}
              </span>
            </button>

            {/* Google-style Circular Profile Avatar Button */}
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              aria-label="Open Verified Profile Editor"
              title={`${context.user.full_name} · ${context.profile.bar_enrollment_number}`}
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-[#E5E4E0] bg-[#EFF4F8] text-xs font-semibold text-[#2B5B84] transition-colors hover:border-[#2B5B84]"
            >
              {avatarUrl && !avatarLoadError ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={avatarUrl}
                  alt={context.user.full_name}
                  onError={() => setAvatarLoadError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{getInitials(context.user.full_name)}</span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main NotebookLM-Style Case Ledger Canvas */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <CaseLedger initialCases={initialCases} />
      </main>

      {/* Medium Profile Editor Modal */}
      <ProfileEditorModal
        open={modalOpen}
        context={context}
        avatarUrl={avatarUrl && !avatarLoadError ? avatarUrl : null}
        onAvatarUpdated={(newUrl) => {
          setAvatarLoadError(false);
          setAvatarUrl(newUrl);
          showToast("Profile photo updated");
        }}
        onProfileSaved={(updatedProfile: LawyerProfileRecord, message: string) => {
          setContext((prev) => ({ ...prev, profile: updatedProfile }));
          setModalOpen(false);
          showToast(message);
        }}
        onClose={() => setModalOpen(false)}
      />

      {/* Instant Toast Confirmation */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-4 py-2.5 text-xs font-medium text-[#2D5A3C]"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
