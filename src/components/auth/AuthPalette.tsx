"use client";

import { useState } from "react";
import { LawyerLoginForm } from "@/components/auth/LawyerLoginForm";
import { LawyerRegisterForm } from "@/components/auth/LawyerRegisterForm";

export function AuthPalette() {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-6 space-y-1.5">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
          Counsel Access
        </span>
        <h1 className="text-2xl font-semibold tracking-tight text-ink-black">
          Lawyer Portal
        </h1>
        <p className="text-sm text-ink-muted">
          Sign in or submit your State Bar credentials for verification.
        </p>
      </div>

      <div className="rounded-xl border border-border-warm bg-surface-white shadow-sm overflow-hidden">
        <div className="grid grid-cols-2 border-b border-border-warm">
          <button
            type="button"
            onClick={() => setActiveTab("login")}
            className={`px-5 py-3.5 text-left transition-colors ${
              activeTab === "login"
                ? "border-b-2 border-ink-brown bg-beige text-ink-black"
                : "bg-surface-white text-ink-muted hover:bg-offwhite"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              Existing Account
            </div>
            <div className="mt-0.5 text-sm font-semibold">Sign In</div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`border-l border-border-warm px-5 py-3.5 text-left transition-colors ${
              activeTab === "register"
                ? "border-b-2 border-ink-brown bg-beige text-ink-black"
                : "bg-surface-white text-ink-muted hover:bg-offwhite"
            }`}
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
              New Enrollment
            </div>
            <div className="mt-0.5 text-sm font-semibold">Register &amp; Verify</div>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === "login" ? <LawyerLoginForm /> : <LawyerRegisterForm />}
        </div>
      </div>
    </div>
  );
}
