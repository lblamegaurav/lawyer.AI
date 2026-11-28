"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut } from "lucide-react";
import type {
  CaseShowcaseRecord,
  LawyerContext,
  LawyerProfileRecord,
} from "@/lib/auth/lawyer-session";
import { CaseLedger } from "@/components/lawyer/CaseLedger";
import { ProfileEditorModal } from "@/components/lawyer/ProfileEditorModal";
import { getLawyerInitials } from "@/lib/ui/format";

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
    <div className="min-h-screen flex flex-col bg-offwhite">
      {/* Top Navigation Bar */}
      <header className="h-16 border-b border-border-warm bg-surface-white px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-md bg-ink-brown text-offwhite flex items-center justify-center font-serif font-bold text-lg tracking-tight">
            L
          </div>
          <span className="text-lg font-semibold tracking-tight text-ink-black">
            LexVerify
          </span>
          <span className="text-border-warm hidden sm:inline">/</span>
          <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
            Verified Advocate
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            title="Logout"
            className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-surface-white px-3 py-1.5 text-xs font-medium text-ink-brown transition-colors hover:bg-beige disabled:opacity-50"
          >
            <LogOut className="h-3.5 w-3.5 text-ink-muted" />
            <span className="hidden sm:inline">
              {signingOut ? "Signing out..." : "Logout"}
            </span>
          </button>

          {/* Circular Profile Avatar Button */}
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            aria-label="Open Profile Editor"
            title={`${context.user.full_name} · ${context.profile.bar_enrollment_number}`}
            className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border-warm bg-beige text-xs font-semibold text-ink-brown transition-colors hover:border-ink-brown"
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
              <span>{getLawyerInitials(context.user.full_name)}</span>
            )}
          </button>
        </div>
      </header>

      {/* Main Case Ledger Canvas */}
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
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 shadow-sm"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
