"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut } from "lucide-react";

export function PortalHeader({
  authenticatedUser,
  barEnrollmentNumber,
  portalLabel,
  avatarUrl,
  backHref,
  backLabel,
}: {
  authenticatedUser?: string | null;
  barEnrollmentNumber?: string | null;
  portalLabel?: "Client Portal" | "Lawyer Portal" | "Admin Portal";
  avatarUrl?: string | null;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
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

  return (
    <header className="h-16 border-b border-border-warm bg-surface-white px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3.5 min-w-0">
        <Link href="/" className="flex items-center gap-2.5 group shrink-0">
          <div className="w-8 h-8 rounded-md bg-ink-brown text-offwhite flex items-center justify-center font-serif font-bold text-lg tracking-tight group-hover:bg-accent-brown-hover transition-colors">
            L
          </div>
          <span className="text-lg font-semibold tracking-tight text-ink-black">
            LexVerify
          </span>
        </Link>

        {portalLabel && (
          <>
            <span className="text-border-warm hidden sm:inline">/</span>
            <span className="hidden sm:inline-flex text-xs font-medium uppercase tracking-wider px-2.5 py-1 rounded-full bg-beige text-ink-brown border border-border-warm">
              {portalLabel}
            </span>
          </>
        )}
      </div>

      <div className="flex items-center gap-3">
        {authenticatedUser ? (
          <div className="flex items-center gap-3">
            {avatarUrl && (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={avatarUrl}
                alt={authenticatedUser}
                className="h-8 w-8 rounded-full border border-border-warm object-cover"
              />
            )}
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium text-ink-black">
                {authenticatedUser}
              </div>
              {barEnrollmentNumber && (
                <div className="font-mono text-[11px] text-ink-muted">
                  {barEnrollmentNumber}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-md border border-border-warm bg-surface-white px-3 py-1.5 text-xs font-medium text-ink-brown transition-colors hover:bg-beige disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5 text-ink-muted" />
              {signingOut ? "Signing out..." : "Logout"}
            </button>
          </div>
        ) : (
          <span className="text-xs font-medium text-ink-muted">
            Legal Workspace
          </span>
        )}

        {backHref && backLabel && (
          <Link
            href={backHref}
            className="text-xs font-medium text-ink-muted hover:text-ink-black transition-colors px-3 py-1.5 rounded-md hover:bg-beige"
          >
            {backLabel}
          </Link>
        )}
      </div>
    </header>
  );
}
