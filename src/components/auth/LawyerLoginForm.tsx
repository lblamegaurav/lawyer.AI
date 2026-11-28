"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";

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
        <div className="rounded-lg border border-border-warm bg-beige p-4">
          <div className="flex items-center gap-2 text-ink-brown">
            <ShieldCheck className="h-4 w-4" />
            <span className="text-xs font-semibold uppercase tracking-wider">
              6-Digit OTP Verification
            </span>
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">
            Code sent via {otpStep.channel === "email" ? "Email" : "SMS"} to{" "}
            <span className="font-mono text-ink-black">{otpStep.maskedTarget}</span>.
          </p>
          {otpStep.devOtpPreview && (
            <div className="mt-2 rounded-md border border-border-warm bg-surface-white px-3 py-1.5 font-mono text-[11px] text-ink-brown">
              Dev Preview OTP:{" "}
              <span className="font-semibold tracking-widest">
                {otpStep.devOtpPreview}
              </span>
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="login-otp-code"
            className="mb-1.5 block text-xs font-medium text-ink-black"
          >
            Verification Code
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
            className="w-full rounded-lg border border-border-warm bg-surface-white px-3.5 py-2.5 font-mono text-base tracking-[0.35em] text-ink-black"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={loading || otpCode.length !== 6}
            className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-ink-brown px-4 py-2.5 text-sm font-medium text-offwhite transition-colors hover:bg-accent-brown-hover disabled:opacity-50"
          >
            {loading ? "Verifying..." : "Verify & Sign In"}
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOtpStep(null);
              setOtpCode("");
              setError(null);
            }}
            className="rounded-lg border border-border-warm bg-surface-white px-3.5 py-2.5 text-xs font-medium text-ink-muted hover:bg-beige"
          >
            Back
          </button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handlePasswordSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="login-identifier"
          className="mb-1.5 block text-xs font-medium text-ink-black"
        >
          Bar Enrollment Number, Email, or Mobile
        </label>
        <input
          id="login-identifier"
          type="text"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          placeholder="UP/04512/2019 or counsel@chambers.in"
          required
          autoComplete="username"
          className="w-full rounded-lg border border-border-warm bg-surface-white px-3.5 py-2.5 text-sm text-ink-black placeholder:text-ink-muted/60"
        />
      </div>

      <div>
        <label
          htmlFor="login-password"
          className="mb-1.5 block text-xs font-medium text-ink-black"
        >
          Password
        </label>
        <input
          id="login-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter password"
          required
          autoComplete="current-password"
          className="w-full rounded-lg border border-border-warm bg-surface-white px-3.5 py-2.5 text-sm text-ink-black placeholder:text-ink-muted/60"
        />
      </div>

      <div className="rounded-lg border border-border-warm bg-offwhite p-3.5">
        <label className="flex cursor-pointer items-center gap-2.5">
          <input
            type="checkbox"
            checked={useOtpChallenge}
            onChange={(e) => setUseOtpChallenge(e.target.checked)}
            className="h-4 w-4 rounded border-border-warm accent-ink-brown"
          />
          <span className="text-xs font-medium text-ink-black">
            Require 6-digit OTP verification
          </span>
        </label>

        {useOtpChallenge && (
          <div className="mt-3 flex items-center gap-4 border-t border-border-warm pt-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Channel
            </span>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-black">
              <input
                type="radio"
                name="otpChannel"
                value="email"
                checked={otpChannel === "email"}
                onChange={() => setOtpChannel("email")}
                className="accent-ink-brown"
              />
              Email
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-ink-black">
              <input
                type="radio"
                name="otpChannel"
                value="sms"
                checked={otpChannel === "sms"}
                onChange={() => setOtpChannel("sms")}
                className="accent-ink-brown"
              />
              Mobile SMS
            </label>
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-ink-brown px-4 py-2.5 text-sm font-medium text-offwhite transition-colors hover:bg-accent-brown-hover disabled:opacity-50"
      >
        <KeyRound className="h-4 w-4" />
        {loading ? "Signing in..." : "Sign In"}
      </button>
    </form>
  );
}
