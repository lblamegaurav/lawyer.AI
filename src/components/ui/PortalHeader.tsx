"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LogOut, Scale } from "lucide-react";

export function PortalHeader({
  authenticatedUser,
  barEnrollmentNumber,
}: {
  authenticatedUser?: string | null;
  barEnrollmentNumber?: string | null;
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
    <header className="border-b border-[#E5E4E0] bg-[#FFFFFF]">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] text-[#2B5B84]">
            <Scale className="h-4 w-4" strokeWidth={1.75} />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight text-[#18181B]">
              LexVerify Counsel Portal
            </div>
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#57534E]">
              BAR CREDENTIAL REGISTRY · INDIA
            </div>
          </div>
        </Link>

        {authenticatedUser ? (
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium text-[#18181B]">
                {authenticatedUser}
              </div>
              {barEnrollmentNumber && (
                <div className="font-mono text-[11px] uppercase tracking-[0.06em] text-[#57534E]">
                  {barEnrollmentNumber}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:bg-[#F9F8F6] disabled:opacity-50"
            >
              <LogOut className="h-3.5 w-3.5 text-[#57534E]" />
              {signingOut ? "Signing out..." : "Sign Out"}
            </button>
          </div>
        ) : (
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-[#57534E]">
            VERIFIED ADVOCATE ACCESS
          </div>
        )}
      </div>
    </header>
  );
}
