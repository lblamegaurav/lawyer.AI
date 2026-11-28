import type { VerificationStatus } from "@/lib/auth/lawyer-session";

const STATUS_STYLE_MAP: Record<
  VerificationStatus,
  { label: string; className: string }
> = {
  active: {
    label: "STATUS / VERIFIED ACTIVE",
    className: "text-[#2D5A3C] bg-[#F0F5F1] border-[#D7E3DB]",
  },
  pending: {
    label: "STATUS / PENDING VERIFICATION",
    className: "text-[#7C5824] bg-[#F8F4EC] border-[#E8DEC8]",
  },
  rejected: {
    label: "STATUS / REJECTED",
    className: "text-[#8C3B32] bg-[#F9F1F0] border-[#EAD5D2]",
  },
  suspended: {
    label: "STATUS / SUSPENDED",
    className: "text-[#8C3B32] bg-[#F9F1F0] border-[#EAD5D2]",
  },
};

export function StatusBadge({ status }: { status: VerificationStatus }) {
  const cfg = STATUS_STYLE_MAP[status];
  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 border rounded-[4px] font-mono text-[11px] font-medium uppercase tracking-[0.08em] ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}
