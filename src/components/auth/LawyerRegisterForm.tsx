"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, FileCheck2, Lock, Send, Upload } from "lucide-react";
import { INDIAN_STATE_BAR_COUNCILS } from "@/lib/constants/legal-data";
import { MicroLabel } from "@/components/ui/MicroLabel";
import {
  BAR_ENROLLMENT_REGEX,
  COP_NUMBER_REGEX,
  INDIAN_MOBILE_REGEX,
  normalizeBarEnrollmentNumber,
  normalizeCopNumber,
  normalizeIndianMobile,
} from "@/lib/validation/auth";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_LIST = ["application/pdf", "image/jpeg", "image/png"];

interface OtpState {
  sent: boolean;
  sending: boolean;
  verifying: boolean;
  verified: boolean;
  token: string;
  code: string;
  cooldown: number;
  error: string | null;
  info: string | null;
  devOtpPreview: string | null;
}

const INITIAL_OTP_STATE: OtpState = {
  sent: false,
  sending: false,
  verifying: false,
  verified: false,
  token: "",
  code: "",
  cooldown: 0,
  error: null,
  info: null,
  devOtpPreview: null,
};

export function LawyerRegisterForm() {
  const router = useRouter();
  const currentYear = new Date().getFullYear();

  // 01 / IDENTITY & CONTACT
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [mobileNumber, setMobileNumber] = useState("");
  const [password, setPassword] = useState("");

  const [emailOtp, setEmailOtp] = useState<OtpState>(INITIAL_OTP_STATE);
  const [mobileOtp, setMobileOtp] = useState<OtpState>(INITIAL_OTP_STATE);

  // 02 / OFFICIAL BAR CREDENTIALS (INDIA)
  const [stateBarCouncil, setStateBarCouncil] = useState<string>(
    INDIAN_STATE_BAR_COUNCILS[0]
  );
  const [barEnrollmentNumber, setBarEnrollmentNumber] = useState("");
  const [copNumber, setCopNumber] = useState("");
  const [yearOfEnrollment, setYearOfEnrollment] = useState(
    String(Math.min(currentYear, 2020))
  );

  // 03 / VERIFICATION DOCUMENTS
  const [barDocument, setBarDocument] = useState<File | null>(null);
  const [govtIdDocument, setGovtIdDocument] = useState<File | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Cooldown countdown timers for Email & Mobile OTPs
  useEffect(() => {
    if (emailOtp.cooldown <= 0 && mobileOtp.cooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailOtp((prev) =>
        prev.cooldown > 0 ? { ...prev, cooldown: prev.cooldown - 1 } : prev
      );
      setMobileOtp((prev) =>
        prev.cooldown > 0 ? { ...prev, cooldown: prev.cooldown - 1 } : prev
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [emailOtp.cooldown, mobileOtp.cooldown]);

  function resetEmailVerification(nextEmail: string) {
    setEmail(nextEmail);
    if (emailOtp.verified || emailOtp.sent) {
      setEmailOtp(INITIAL_OTP_STATE);
    }
  }

  function resetMobileVerification(nextMobile: string) {
    setMobileNumber(nextMobile);
    if (mobileOtp.verified || mobileOtp.sent) {
      setMobileOtp(INITIAL_OTP_STATE);
    }
  }

  async function handleSendOtp(channel: "email" | "sms") {
    const target = channel === "email" ? email.trim().toLowerCase() : normalizeIndianMobile(mobileNumber);
    const setState = channel === "email" ? setEmailOtp : setMobileOtp;

    if (channel === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) {
      setState((prev) => ({ ...prev, error: "Enter a valid email address first." }));
      return;
    }
    if (channel === "sms" && !INDIAN_MOBILE_REGEX.test(target)) {
      setState((prev) => ({
        ...prev,
        error: "Enter a valid 10-digit Indian mobile number (+91).",
      }));
      return;
    }

    setState((prev) => ({ ...prev, sending: true, error: null, info: null }));
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          purpose: "registration",
          target,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState((prev) => ({
          ...prev,
          sending: false,
          cooldown: data.retryAfterSeconds ?? prev.cooldown,
          error: data.error ?? "Unable to send OTP.",
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        sending: false,
        sent: true,
        cooldown: data.cooldownSeconds ?? 60,
        info: data.message,
        devOtpPreview: typeof data.devOtpCode === "string" ? data.devOtpCode : null,
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        sending: false,
        error: "Network error while sending OTP.",
      }));
    }
  }

  async function handleVerifyOtp(channel: "email" | "sms") {
    const target = channel === "email" ? email.trim().toLowerCase() : normalizeIndianMobile(mobileNumber);
    const state = channel === "email" ? emailOtp : mobileOtp;
    const setState = channel === "email" ? setEmailOtp : setMobileOtp;

    if (state.code.length !== 6) {
      setState((prev) => ({ ...prev, error: "Enter the 6-digit OTP code." }));
      return;
    }

    setState((prev) => ({ ...prev, verifying: true, error: null }));
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channel,
          purpose: "registration",
          target,
          code: state.code,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState((prev) => ({
          ...prev,
          verifying: false,
          error: data.error ?? "Invalid OTP code.",
        }));
        return;
      }

      setState((prev) => ({
        ...prev,
        verifying: false,
        verified: true,
        token: data.verificationToken,
        error: null,
        info: "Verified",
      }));
    } catch {
      setState((prev) => ({
        ...prev,
        verifying: false,
        error: "Network error verifying OTP.",
      }));
    }
  }

  function handleFileSelect(
    file: File | null,
    setter: (f: File | null) => void,
    label: string
  ) {
    setFormError(null);
    if (!file) {
      setter(null);
      return;
    }
    if (!ALLOWED_MIME_LIST.includes(file.type)) {
      setFormError(`${label} must be a PDF, JPG, or PNG file.`);
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setFormError(`${label} exceeds the 5 MB file size limit.`);
      return;
    }
    setter(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!emailOtp.verified || !emailOtp.token) {
      setFormError("Complete 6-digit Email OTP verification in Section 01 before submitting.");
      return;
    }
    if (!mobileOtp.verified || !mobileOtp.token) {
      setFormError("Complete 6-digit Mobile OTP verification in Section 01 before submitting.");
      return;
    }

    const normalizedBar = normalizeBarEnrollmentNumber(barEnrollmentNumber);
    if (!BAR_ENROLLMENT_REGEX.test(normalizedBar)) {
      setFormError(
        "Bar Enrollment Number must follow official format, e.g., UP/04512/2019."
      );
      return;
    }

    const normalizedCop = normalizeCopNumber(copNumber);
    if (!COP_NUMBER_REGEX.test(normalizedCop)) {
      setFormError("Enter a valid AIBE / Certificate of Practice (COP) number.");
      return;
    }

    const parsedYear = Number.parseInt(yearOfEnrollment, 10);
    if (!Number.isFinite(parsedYear) || parsedYear < 1960 || parsedYear > currentYear) {
      setFormError(`Year of Enrollment must be between 1960 and ${currentYear}.`);
      return;
    }

    if (!barDocument || !govtIdDocument) {
      setFormError("Both Bar Council ID/COP and Government Photo ID documents are required.");
      return;
    }

    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("fullName", fullName.trim());
      formData.set("email", email.trim().toLowerCase());
      formData.set("mobileNumber", normalizeIndianMobile(mobileNumber));
      formData.set("password", password);
      formData.set("stateBarCouncil", stateBarCouncil);
      formData.set("barEnrollmentNumber", normalizedBar);
      formData.set("copNumber", normalizedCop);
      formData.set("yearOfEnrollment", String(parsedYear));
      formData.set("emailVerificationToken", emailOtp.token);
      formData.set("mobileVerificationToken", mobileOtp.token);
      formData.set("barDocument", barDocument);
      formData.set("govtIdDocument", govtIdDocument);

      const res = await fetch("/api/auth/register", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setFormError(data.error ?? "Registration could not be completed.");
        return;
      }

      router.push(data.redirectTo || "/verification-pending");
      router.refresh();
    } catch {
      setFormError("Network error while submitting verification dossier.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* SECTION 01 / IDENTITY & CONTACT */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E4E0] pb-2">
          <MicroLabel>01 / IDENTITY & CONTACT</MicroLabel>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
            OTP REQUIRED
          </span>
        </div>

        <div>
          <label
            htmlFor="reg-fullname"
            className="mb-1.5 block text-xs font-medium text-[#18181B]"
          >
            Full Name <span className="text-[#57534E]">(Exact match as per Bar Council Certificate)</span>
          </label>
          <input
            id="reg-fullname"
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g., Advocate Aarav Sharma"
            required
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#A8A29E]"
          />
        </div>

        {/* Email + 6-digit OTP */}
        <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="reg-email" className="text-xs font-medium text-[#18181B]">
              Email Address
            </label>
            {emailOtp.verified && (
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2D5A3C]">
                <Check className="h-3 w-3" /> VERIFIED
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              id="reg-email"
              type="email"
              value={email}
              onChange={(e) => resetEmailVerification(e.target.value)}
              placeholder="counsel@chambers.in"
              required
              disabled={emailOtp.verified}
              className="flex-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A8A29E] disabled:bg-[#F3F2EE]"
            />
            {!emailOtp.verified && (
              <button
                type="button"
                onClick={() => handleSendOtp("email")}
                disabled={emailOtp.sending || emailOtp.cooldown > 0}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#2B5B84] hover:bg-[#EFF4F8] disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                {emailOtp.sending
                  ? "Sending..."
                  : emailOtp.cooldown > 0
                  ? `Resend (${emailOtp.cooldown}s)`
                  : emailOtp.sent
                  ? "Resend OTP"
                  : "Send OTP"}
              </button>
            )}
          </div>
          {emailOtp.sent && !emailOtp.verified && (
            <div className="space-y-2 pt-1">
              {emailOtp.devOtpPreview && (
                <div className="rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] px-3 py-1.5 font-mono text-[11px] text-[#2B5B84]">
                  LOCAL DEV PREVIEW OTP: <span className="font-semibold tracking-widest">{emailOtp.devOtpPreview}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={emailOtp.code}
                  onChange={(e) =>
                    setEmailOtp((prev) => ({
                      ...prev,
                      code: e.target.value.replace(/\D/g, "").slice(0, 6),
                    }))
                  }
                  placeholder="6-digit Email OTP"
                  className="w-40 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs tracking-[0.2em] text-[#18181B]"
                />
                <button
                  type="button"
                  onClick={() => handleVerifyOtp("email")}
                  disabled={emailOtp.verifying || emailOtp.code.length !== 6}
                  className="rounded-[4px] bg-[#2B5B84] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#22496A] disabled:opacity-50"
                >
                  {emailOtp.verifying ? "Verifying..." : "Verify Email"}
                </button>
              </div>
            </div>
          )}
          {emailOtp.error && <p className="text-xs text-[#8C3B32]">{emailOtp.error}</p>}
        </div>

        {/* Mobile + 6-digit OTP */}
        <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <label htmlFor="reg-mobile" className="text-xs font-medium text-[#18181B]">
              Mobile Number (India +91)
            </label>
            {mobileOtp.verified && (
              <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2D5A3C]">
                <Check className="h-3 w-3" /> VERIFIED
              </span>
            )}
          </div>
          <div className="flex gap-2">
            <input
              id="reg-mobile"
              type="tel"
              value={mobileNumber}
              onChange={(e) => resetMobileVerification(e.target.value)}
              placeholder="+91 98765 43210"
              required
              disabled={mobileOtp.verified}
              className="flex-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-sm text-[#18181B] placeholder:text-[#A8A29E] disabled:bg-[#F3F2EE]"
            />
            {!mobileOtp.verified && (
              <button
                type="button"
                onClick={() => handleSendOtp("sms")}
                disabled={mobileOtp.sending || mobileOtp.cooldown > 0}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#2B5B84] hover:bg-[#EFF4F8] disabled:opacity-50"
              >
                <Send className="h-3 w-3" />
                {mobileOtp.sending
                  ? "Sending..."
                  : mobileOtp.cooldown > 0
                  ? `Resend (${mobileOtp.cooldown}s)`
                  : mobileOtp.sent
                  ? "Resend OTP"
                  : "Send OTP"}
              </button>
            )}
          </div>
          {mobileOtp.sent && !mobileOtp.verified && (
            <div className="space-y-2 pt-1">
              {mobileOtp.devOtpPreview && (
                <div className="rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] px-3 py-1.5 font-mono text-[11px] text-[#2B5B84]">
                  LOCAL DEV PREVIEW OTP: <span className="font-semibold tracking-widest">{mobileOtp.devOtpPreview}</span>
                </div>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={mobileOtp.code}
                  onChange={(e) =>
                    setMobileOtp((prev) => ({
                      ...prev,
                      code: e.target.value.replace(/\D/g, "").slice(0, 6),
                    }))
                  }
                  placeholder="6-digit SMS OTP"
                  className="w-40 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs tracking-[0.2em] text-[#18181B]"
                />
                <button
                  type="button"
                  onClick={() => handleVerifyOtp("sms")}
                  disabled={mobileOtp.verifying || mobileOtp.code.length !== 6}
                  className="rounded-[4px] bg-[#2B5B84] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#22496A] disabled:opacity-50"
                >
                  {mobileOtp.verifying ? "Verifying..." : "Verify Mobile"}
                </button>
              </div>
            </div>
          )}
          {mobileOtp.error && <p className="text-xs text-[#8C3B32]">{mobileOtp.error}</p>}
        </div>

        <div>
          <label
            htmlFor="reg-password"
            className="mb-1.5 block text-xs font-medium text-[#18181B]"
          >
            Account Password
          </label>
          <input
            id="reg-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min 8 chars, uppercase, number & special character"
            required
            minLength={8}
            autoComplete="new-password"
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B] placeholder:text-[#A8A29E]"
          />
          <p className="mt-1 text-[11px] text-[#57534E]">
            Must include uppercase, lowercase, digit, and special character.
          </p>
        </div>
      </section>

      {/* SECTION 02 / OFFICIAL BAR CREDENTIALS (INDIA) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E4E0] pb-2">
          <MicroLabel>02 / OFFICIAL BAR CREDENTIALS (INDIA)</MicroLabel>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
            UNIQUE REGISTRY LOCK
          </span>
        </div>

        <div>
          <label
            htmlFor="reg-bar-council"
            className="mb-1.5 block text-xs font-medium text-[#18181B]"
          >
            State Bar Council
          </label>
          <select
            id="reg-bar-council"
            value={stateBarCouncil}
            onChange={(e) => setStateBarCouncil(e.target.value)}
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#18181B]"
          >
            {INDIAN_STATE_BAR_COUNCILS.map((council) => (
              <option key={council} value={council}>
                {council}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="reg-bar-number"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Bar Enrollment Number
            </label>
            <input
              id="reg-bar-number"
              type="text"
              value={barEnrollmentNumber}
              onChange={(e) => setBarEnrollmentNumber(e.target.value.toUpperCase())}
              placeholder="UP/04512/2019"
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm uppercase text-[#18181B] placeholder:text-[#A8A29E]"
            />
          </div>

          <div>
            <label
              htmlFor="reg-enrollment-year"
              className="mb-1.5 block text-xs font-medium text-[#18181B]"
            >
              Year of Enrollment
            </label>
            <input
              id="reg-enrollment-year"
              type="number"
              min={1960}
              max={currentYear}
              value={yearOfEnrollment}
              onChange={(e) => setYearOfEnrollment(e.target.value)}
              required
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm text-[#18181B]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reg-cop-number"
            className="mb-1.5 block text-xs font-medium text-[#18181B]"
          >
            AIBE / Certificate of Practice (COP) Number
          </label>
          <input
            id="reg-cop-number"
            type="text"
            value={copNumber}
            onChange={(e) => setCopNumber(e.target.value.toUpperCase())}
            placeholder="COP/UP/2020/09124"
            required
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3.5 py-2.5 font-mono text-sm uppercase text-[#18181B] placeholder:text-[#A8A29E]"
          />
        </div>
      </section>

      {/* SECTION 03 / VERIFICATION DOCUMENTS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#E5E4E0] pb-2">
          <MicroLabel>03 / VERIFICATION DOCUMENTS</MicroLabel>
          <span className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
            <Lock className="h-3 w-3" /> PRIVATE ENCRYPTED VAULT
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex cursor-pointer flex-col justify-between rounded-[4px] border border-dashed border-[#D5D3CD] bg-[#F9F8F6] p-4 transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8]/40">
            <div className="space-y-1">
              <MicroLabel>DOCUMENT 01 · BAR ID / COP</MicroLabel>
              <p className="text-xs font-medium text-[#18181B]">
                State Bar Council ID Card or Certificate of Practice
              </p>
              <p className="text-[11px] text-[#57534E]">PDF, JPG, or PNG · Max 5 MB</p>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#2B5B84]">
              {barDocument ? (
                <>
                  <FileCheck2 className="h-4 w-4 text-[#2D5A3C]" />
                  <span className="truncate text-[#2D5A3C]">{barDocument.name}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Select file...</span>
                </>
              )}
            </div>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) =>
                handleFileSelect(
                  e.target.files?.[0] ?? null,
                  setBarDocument,
                  "State Bar Council ID / COP"
                )
              }
            />
          </label>

          <label className="flex cursor-pointer flex-col justify-between rounded-[4px] border border-dashed border-[#D5D3CD] bg-[#F9F8F6] p-4 transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8]/40">
            <div className="space-y-1">
              <MicroLabel>DOCUMENT 02 · GOVT PHOTO ID</MicroLabel>
              <p className="text-xs font-medium text-[#18181B]">
                Aadhaar Card, PAN Card, or Voter ID
              </p>
              <p className="text-[11px] text-[#57534E]">PDF, JPG, or PNG · Max 5 MB</p>
            </div>
            <div className="mt-3 flex items-center gap-2 text-xs font-medium text-[#2B5B84]">
              {govtIdDocument ? (
                <>
                  <FileCheck2 className="h-4 w-4 text-[#2D5A3C]" />
                  <span className="truncate text-[#2D5A3C]">{govtIdDocument.name}</span>
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" />
                  <span>Select file...</span>
                </>
              )}
            </div>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
              className="sr-only"
              onChange={(e) =>
                handleFileSelect(
                  e.target.files?.[0] ?? null,
                  setGovtIdDocument,
                  "Government Photo ID"
                )
              }
            />
          </label>
        </div>
      </section>

      {formError && (
        <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-4 py-3 text-xs leading-relaxed text-[#8C3B32]">
          {formError}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full rounded-[4px] bg-[#2B5B84] px-4 py-3 text-sm font-medium text-[#FFFFFF] transition-colors hover:bg-[#22496A] disabled:opacity-50"
      >
        {submitting
          ? "Validating & Submitting Verification Dossier..."
          : "Submit Credentials for Bar Verification"}
      </button>
    </form>
  );
}
