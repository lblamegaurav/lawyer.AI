import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

const ERROR_MESSAGES: Record<string, string> = {
  google_oauth_unconfigured:
    "Google OAuth credentials are not configured yet. Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET (or Supabase Auth with Google enabled) in .env.local.",
  google_oauth_unavailable:
    "Google Sign-In is currently unavailable. Verify your Google OAuth provider settings.",
  invalid_oauth_state:
    "Google sign-in session expired or state mismatch. Please try again.",
  unverified_google_email:
    "Your Google account email must be verified to continue.",
};

export function UserGoogleLoginCard({
  errorCode,
}: {
  errorCode?: string | null;
}) {
  const errorMessage = errorCode
    ? ERROR_MESSAGES[errorCode] ??
      "Google sign-in could not be completed. Please try again."
    : null;

  return (
    <div className="mx-auto w-full max-w-md space-y-5 py-6 sm:py-12">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#18181B]"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Portal Selection
      </Link>

      <div className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="border-b border-[#E5E4E0] bg-[#F9F8F6] px-6 py-5">
          <MicroLabel>USER PORTAL · GOOGLE AUTHENTICATOR</MicroLabel>
          <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-[#18181B]">
            Continue with Google
          </h1>
          <p className="mt-1 text-xs text-[#57534E]">
            Authenticate directly via your Google account. No PIN required.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <a
            href="/api/auth/user/google/start"
            className="flex w-full items-center justify-center gap-3 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-4 py-3 text-sm font-medium text-[#18181B] transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8]"
          >
            <GoogleMark />
            <span>Continue with Google</span>
          </a>

          {errorMessage && (
            <div className="rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3.5 py-2.5 text-xs leading-relaxed text-[#8C3B32]">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
