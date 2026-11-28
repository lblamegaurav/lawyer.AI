import Link from "next/link";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export default function CaseNotFoundPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F9F8F6] px-6 py-12">
      <div className="w-full max-w-md rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-6 space-y-4">
        <div className="flex items-center gap-2 text-[#8C3B32]">
          <ShieldAlert className="h-4 w-4" />
          <MicroLabel className="text-[#8C3B32]">
            CASE RECORD UNAVAILABLE
          </MicroLabel>
        </div>

        <h1 className="text-lg font-semibold text-[#18181B]">
          Matter Not Found or Restricted
        </h1>
        <p className="text-xs leading-relaxed text-[#57534E]">
          This case workspace does not exist or is not assigned to your verified
          counsel profile.
        </p>

        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-4 py-2 text-xs font-medium text-[#FFFFFF] hover:bg-[#22496A]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Return to Case Ledger
        </Link>
      </div>
    </div>
  );
}
