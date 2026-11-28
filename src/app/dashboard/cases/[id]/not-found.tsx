import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export default function CaseNotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#faf8f5] px-6 py-12">
      <div className="w-full max-w-md rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#991b1b]">
          <ShieldAlert className="h-4 w-4" />
          <MicroLabel className="text-[#991b1b]">
            CASE RECORD UNAVAILABLE
          </MicroLabel>
        </div>

        <h1 className="text-lg font-semibold text-[#14110f]">
          Matter Not Found or Restricted
        </h1>
        <p className="text-xs leading-relaxed text-[#6e5d53]">
          This case workspace does not exist or is not assigned to your verified
          counsel profile.
        </p>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#2c1e16] px-4 py-2 text-xs font-medium text-[#ffffff] hover:bg-[#261811]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Case Ledger
        </Link>
      </div>
    </div>
  );
}
