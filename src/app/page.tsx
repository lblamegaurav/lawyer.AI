import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { PortalHeader } from "@/components/ui/PortalHeader";
import {
  getAuthenticatedLawyerContext,
  getStatusRedirectPath,
} from "@/lib/auth/lawyer-session";
import { getAuthenticatedClientUser } from "@/lib/auth/user-session";

async function PortalEntrySelector() {
  await connection();
  const lawyerContext = await getAuthenticatedLawyerContext();
  if (lawyerContext) {
    redirect(getStatusRedirectPath(lawyerContext.profile.verification_status));
  }

  const clientUser = await getAuthenticatedClientUser();
  if (clientUser) {
    redirect("/user");
  }

  return (
    <div className="w-full max-w-4xl mx-auto text-center">
      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-beige border border-border-warm text-xs font-medium uppercase tracking-widest text-ink-brown mb-7">
        Legal Intelligence Platform
      </div>

      <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink-black mb-4">
        LexVerify
      </h1>

      <p className="text-base sm:text-lg text-ink-muted max-w-2xl mx-auto mb-12 leading-relaxed">
        Connecting clients and verified advocates through structured intake,
        document analysis, and case workspaces.
      </p>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto text-left">
        {/* USER / CLIENT PORTAL */}
        <div className="rounded-xl border border-border-warm bg-surface-white p-8 shadow-sm flex flex-col justify-between">
          <div>
            <div className="w-11 h-11 rounded-lg bg-beige border border-border-warm flex items-center justify-center text-ink-brown font-semibold text-sm mb-6">
              US
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Client Portal
            </span>
            <h2 className="text-xl font-semibold text-ink-black mt-1 mb-2">
              User Login
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed">
              Submit your case, upload files, and ask AI with Google sign-in.
            </p>
          </div>
          <Link
            href="/user/login"
            className="mt-8 w-full py-3 px-4 rounded-lg bg-beige border border-border-warm text-ink-brown text-sm font-medium hover:bg-beige-dark transition-colors text-center"
          >
            Continue with Google &rarr;
          </Link>
        </div>

        {/* LAWYER PORTAL */}
        <div className="rounded-xl border border-ink-brown bg-ink-brown p-8 shadow-sm flex flex-col justify-between text-offwhite">
          <div>
            <div className="w-11 h-11 rounded-lg bg-offwhite/10 border border-offwhite/20 flex items-center justify-center text-offwhite font-semibold text-sm mb-6">
              LW
            </div>
            <span className="text-xs font-semibold uppercase tracking-wider text-beige/80">
              Lawyer Portal
            </span>
            <h2 className="text-xl font-semibold text-offwhite mt-1 mb-2">
              Lawyer Login
            </h2>
            <p className="text-sm text-beige/80 leading-relaxed">
              Review assigned matters, documents, hearings, and client chat.
            </p>
          </div>
          <Link
            href="/lawyer"
            className="mt-8 w-full py-3 px-4 rounded-lg bg-offwhite text-ink-brown text-sm font-medium hover:bg-beige transition-colors text-center"
          >
            Lawyer Login / Signup &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-offwhite">
      <PortalHeader />
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        <Suspense
          fallback={
            <div className="w-full max-w-md rounded-xl border border-border-warm bg-surface-white p-8 text-center text-xs font-medium text-ink-muted">
              Loading portal...
            </div>
          }
        >
          <PortalEntrySelector />
        </Suspense>
      </main>
    </div>
  );
}
