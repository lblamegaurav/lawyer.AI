"use client";

import { useState } from "react";
import { LawyerLoginForm } from "@/components/auth/LawyerLoginForm";
import { LawyerRegisterForm } from "@/components/auth/LawyerRegisterForm";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function AuthPalette() {
  const [activeTab, setActiveTab] = useState<"login" | "register">("login");

  return (
    <div className="mx-auto w-full max-w-2xl">
      <div className="mb-6 space-y-2">
        <MicroLabel>GATE 01 · COUNSEL ONBOARDING & ACCESS</MicroLabel>
        <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
          Verified Advocate Authentication
        </h1>
        <p className="text-sm leading-relaxed text-[#57534E]">
          Access is restricted to Advocates enrolled with a recognized State Bar Council
          of India and holding a valid Certificate of Practice.
        </p>
      </div>

      <div className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]">
        {/* Segmented Auth Tabs */}
        <div className="grid grid-cols-2 border-b border-[#E5E4E0]">
          <button
            type="button"
            onClick={() => setActiveTab("login")}
            className={`px-5 py-3.5 text-left transition-colors ${
              activeTab === "login"
                ? "border-b-2 border-[#2B5B84] bg-[#EFF4F8] text-[#18181B]"
                : "bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
            }`}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#57534E]">
              EXISTING COUNSEL
            </div>
            <div className="mt-0.5 text-sm font-semibold">Sign In</div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("register")}
            className={`border-l border-[#E5E4E0] px-5 py-3.5 text-left transition-colors ${
              activeTab === "register"
                ? "border-b-2 border-[#2B5B84] bg-[#EFF4F8] text-[#18181B]"
                : "bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
            }`}
          >
            <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#57534E]">
              NEW ENROLLMENT
            </div>
            <div className="mt-0.5 text-sm font-semibold">Register & Verify</div>
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {activeTab === "login" ? <LawyerLoginForm /> : <LawyerRegisterForm />}
        </div>
      </div>

      <footer className="mt-6 flex flex-col items-start justify-between gap-2 border-t border-[#E5E4E0] pt-4 text-[11px] text-[#57534E] sm:flex-row sm:items-center">
        <span className="font-mono uppercase tracking-[0.08em]">
          BAR COUNCIL VERIFICATION STANDARD · PRIVATE DOCUMENT VAULT
        </span>
        <span>All submitted identity records are verified prior to chamber activation.</span>
      </footer>
    </div>
  );
}
