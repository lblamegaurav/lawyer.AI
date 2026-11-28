import type { ReactNode } from "react";

export function MicroLabel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-muted ${className}`}
    >
      {children}
    </span>
  );
}
