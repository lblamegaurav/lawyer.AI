import type { VerificationStatus } from "@/lib/auth/lawyer-session";

const STATUS_STYLE_MAP: Record<
  VerificationStatus,
  { dot: string; label: string; className: string }
> = {
  active: {
    dot: "bg-emerald-600",
    label: "Verified Active",
    className: "text-emerald-800 bg-emerald-50 border-emerald-200",
  },
  pending: {
    dot: "bg-amber-500",
    label: "Pending Review",
    className: "text-ink-brown bg-beige border-border-warm",
  },
  rejected: {
    dot: "bg-red-600",
    label: "Action Required",
    className: "text-red-800 bg-red-50 border-red-200",
  },
  suspended: {
    dot: "bg-red-700",
    label: "Suspended",
    className: "text-red-900 bg-red-50 border-red-200",
  },
};

export function StatusBadge({ status }: { status: VerificationStatus }) {
  const cfg = STATUS_STYLE_MAP[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${cfg.className}`}
    >
      <span className={`h-2 w-2 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
