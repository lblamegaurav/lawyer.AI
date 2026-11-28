"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LockKeyhole, ShieldAlert } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function AdminLoginGate() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [masterPassword, setMasterPassword] = useState("");
  const [pin, setPin] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lockedUntil, setLockedUntil] = useState<string | null>(null);
  const [secondsRemaining, setSecondsRemaining] = useState(0);

  useEffect(() => {
    if (!lockedUntil) {
      return;
    }

    const interval = setInterval(() => {
      const diff = Math.max(0, Math.ceil((Date.parse(lockedUntil) - Date.now()) / 1000));
      setSecondsRemaining(diff);
      if (diff <= 0) {
        setLockedUntil(null);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [lockedUntil]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          masterPassword,
          pin: pin.trim(),
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        if (res.status === 429 && data.lockedUntil) {
          setLockedUntil(data.lockedUntil);
          setSecondsRemaining(
            Math.max(1, Math.ceil((Date.parse(data.lockedUntil) - Date.now()) / 1000))
          );
        }
        setError(data.error ?? "Access denied.");
        return;
      }

      router.push(data.redirectTo || "/admin/dashboard");
      router.refresh();
    } catch {
      setError("Network error communicating with security gate.");
    } finally {
      setLoading(false);
    }
  }

  const minutes = Math.floor(secondsRemaining / 60);
  const secs = secondsRemaining % 60;

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] px-6 py-12">
      <div className="w-full max-w-md rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="border-b border-[#E5E4E0] bg-[#F9F8F6] px-6 py-5">
          <div className="flex items-center justify-between">
            <MicroLabel>RESTRICTED TERMINAL · NOINDEX</MicroLabel>
            <LockKeyhole className="h-4 w-4 text-[#2B5B84]" />
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-[#18181B]">
            Registrar Security Gate
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
            Three-factor administrative verification required. Three consecutive failures
            enforce an automatic 15-minute lockout.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label
              htmlFor="admin-email"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Registrar Email / Username
            </label>
            <input
              id="admin-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="registrar@lexverify.in"
              required
              autoComplete="username"
              disabled={secondsRemaining > 0}
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] disabled:bg-[#F9F8F6]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Master Password
            </label>
            <input
              id="admin-password"
              type="password"
              value={masterPassword}
              onChange={(e) => setMasterPassword(e.target.value)}
              placeholder="Enter master password"
              required
              autoComplete="current-password"
              disabled={secondsRemaining > 0}
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] disabled:bg-[#F9F8F6]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-pin"
              className="mb-1.5 block font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]"
            >
              6-DIGIT SECURITY PIN
            </label>
            <input
              id="admin-pin"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              placeholder="••••••"
              required
              disabled={secondsRemaining > 0}
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-base tracking-[0.4em] text-[#18181B] disabled:bg-[#F9F8F6]"
            />
          </div>

          {secondsRemaining > 0 && (
            <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] p-3.5 text-xs text-[#8C3B32]">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em]">
                <ShieldAlert className="h-3.5 w-3.5" />
                LOCKOUT ACTIVE
              </div>
              <p className="mt-1">
                Retry available in{" "}
                <span className="font-mono font-semibold">
                  {String(minutes).padStart(2, "0")}:{String(secs).padStart(2, "0")}
                </span>
              </p>
            </div>
          )}

          {error && secondsRemaining === 0 && (
            <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs text-[#8C3B32]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading || secondsRemaining > 0 || pin.length !== 6}
            className="w-full rounded-[4px] bg-[#2B5B84] px-4 py-2.5 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
          >
            {loading ? "Verifying Clearance..." : "Unlock Verification Console"}
          </button>
        </form>
      </div>
    </div>
  );
}
