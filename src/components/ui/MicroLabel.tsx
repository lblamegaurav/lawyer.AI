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
      className={`font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#57534E] ${className}`}
    >
      {children}
    </span>
  );
}
