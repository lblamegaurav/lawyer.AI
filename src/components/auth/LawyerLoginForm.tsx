"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function LawyerLoginForm() {
  const router = useRouter();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [useOtpChallenge, setUseOtpChallenge] = useState(false);
  const [otpChannel, setOtpChannel] = useState<"email" | "sms">("email");

  const [otpStep, setOtpStep] = useState<{
    maskedTarget: string;
    channel: "email" | "sms";
    devOtpPreview?: string | null;
  } | null>(null);
  const [otpCode, setOtpCode] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handlePasswordSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier,
          password,
          useOtpChallenge,
          otpChannel,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "Authentication failed.");
        return;
      }

      if (data.requiresOtp) {
        setOtpStep({
          maskedTarget: data.maskedTarget,
          channel: data.channel,
          devOtpPreview: typeof data.devOtpCode === "string" ? data.devOtpCode : null,
        });
        return;
      }

      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while verifying credentials.");
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpVerifySubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: otpCode }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error ?? "OTP verification failed.");
        return;
      }

      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while verifying 6-digit OTP.");
    } finally {
      setLoading(false);
    }
  }

  if (otpStep) {
    return (
      <form onSubmit={handleOtpVerifySubmit} className="space-y-5">
        <div className="rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] p-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#2B5B84]" />
            <MicroLabel className="text-[#2B5B84]">
              SECOND-FACTOR CHALLENGE · 6-DIGIT OTP
            </MicroLabel>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
            A one-time verification code has been dispatched via{" "}
            <span className="font-medium text-[#18181B]">
              {otpStep.channel === "email" ? "Email" : "SMS"}
            </span>{" "}
            to <span className="font-mono text-[#18181B]">{otpStep.maskedTarget}</span>.
          </p>
          {otpStep.devOtpPreview && (
            <div className="mt-2 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-[11px] text-[#2B5B84]">
              LOCAL DEV PREVIEW OTP:{" "}
              <span className="font-semibold tracking-widest">
                {otpStep.devOtpPreview}
              </span>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="login-otp-code"
            className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]"
          >
            6-DIGIT VERIFICATION CODE
          </label>
          <input
            id="login-otp-code"
            type="text"
            inputMode="numeric"
            maxLength={6}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            placeholder="000000"
            required
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-base tracking-[0.35em] text-[#18181B] placeholder:text-[#A8A29E]"
          />
        </div>

        {error && (
          <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs text-[#8C3B32]">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading || otpCode.length !== 6}
            className="flex flex-1 items-center justify-center gap-2 rounded-[4px] bg-[#2B5B84] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
          >
            {loading ? "Verifying Code..." : "Verify & Continue"}
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOtpStep(null);
              setOtpCode("");
              setError(null);
            }}
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-medium text-[#57534E] hover:bg-[#F9F8F6]"
          >
            Back
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handlePasswordSubmit} className="space-y-5">
      <div>
        <MicroLabel>COUNSEL AUTHENTICATION</MicroLabel>
        <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
          Sign in using your State Bar Enrollment Number (e.g.,{" "}
          <span className="font-mono text-[#18181B]">UP/04512/2019</span>) or registered
          email / mobile number.
        </p>
      </div>

      <div>
        <label
          htmlFor="login-identifier"
          className="mb-1.5 block text-xs font-medium text-[#18181B]"
        >
          Bar Enrollment Number, Email, or Mobile
        </label>
        <input
          id="login-identifier"
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="UP/04512/2019 or advocate@chambers.in"
          required
          autoComplete="username"
          className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#A8A29E]"
        />
      </div>

      <div>
        <label
          htmlFor="login-password"
          className="mb-1.5 block text-xs font-medium text-[#18181B]"
        >
          Password
        </label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter your password"
          required
          autoComplete="current-password"
          className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#A8A29E]"
        />
      </div>

      <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5">
        <label className="flex cursor-pointer items-start gap-2.5">
          <input
            type="checkbox"
            checked={useOtpChallenge}
            onChange={(e) => setUseOtpChallenge(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded-[3px] border-[#E5E4E0] accent-[#2B5B84]"
          />
          <div className="flex-1">
            <span className="block text-xs font-medium text-[#18181B]">
              Verify sign-in with an additional 6-digit OTP
            </span>
            <span className="mt-0.5 block text-[11px] text-[#57534E]">
              Optional two-step verification sent to your verified email or mobile.
            </span>
          </div>
        </label>

        {useOtpChallenge && (
          <div className="mt-3 flex items-center gap-4 border-t border-[#E5E4E0] pt-2.5">
            <MicroLabel>CHANNEL</MicroLabel>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#18181B]">
              <input
                type="radio"
                name="otpChannel"
                value="email"
                checked={otpChannel === "email"}
                onChange={() => setOtpChannel("email")}
                className="accent-[#2B5B84]"
              />
              Registered Email
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-[#18181B]">
              <input
                type="radio"
                name="otpChannel"
                value="sms"
                checked={otpChannel === "sms"}
                onChange={() => setOtpChannel("sms")}
                className="accent-[#2B5B84]"
              />
              Registered Mobile SMS
            </label>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs text-[#8C3B32]">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-[4px] bg-[#2B5B84] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
      >
        <KeyRound className="h-4 w-4" />
        {loading ? "Authenticating..." : "Sign In to Counsel Portal"}
      </button>
    </form>
  );
}
