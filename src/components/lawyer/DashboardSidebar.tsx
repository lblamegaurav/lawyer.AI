"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Briefcase, LayoutGrid, ShieldCheck } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function DashboardSidebar({
  barEnrollmentNumber,
  stateBarCouncil,
}: {
  barEnrollmentNumber: string;
  stateBarCouncil: string;
}) {
  const pathname = usePathname();

  const navItems = [
    {
      href: "/dashboard",
      label: "Chamber Overview",
      code: "01",
      icon: LayoutGrid,
      active: pathname === "/dashboard",
    },
    {
      href: "/dashboard/profile",
      label: "Edit Practice Profile",
      code: "02",
      icon: Briefcase,
      active: pathname === "/dashboard/profile",
    },
  ];

  return (
    <aside className="w-full shrink-0 border-b border-[#E5E4E0] bg-[#FFFFFF] lg:w-64 lg:border-b-0 lg:border-r">
      <div className="p-5 space-y-6">
        <div className="rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] p-3.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#2D5A3C]">
            <ShieldCheck className="h-3.5 w-3.5" />
            VERIFIED COUNSEL
          </div>
          <div className="mt-1.5 font-mono text-xs font-semibold text-[#18181B]">
            {barEnrollmentNumber}
          </div>
          <div className="mt-0.5 text-[11px] leading-snug text-[#57534E]">
            {stateBarCouncil}
          </div>
        </div>

        <nav aria-label="Verified counsel workspace" className="space-y-1.5">
          <MicroLabel className="block px-2 pb-1">WORKSPACE</MicroLabel>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-between rounded-[4px] border px-3 py-2.5 text-xs font-medium transition-colors ${
                  item.active
                    ? "border-[#2B5B84]/30 bg-[#EFF4F8] text-[#18181B]"
                    : "border-transparent text-[#57534E] hover:bg-[#F9F8F6] hover:text-[#18181B]"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    className={`h-4 w-4 ${
                      item.active ? "text-[#2B5B84]" : "text-[#57534E]"
                    }`}
                  />
                  {item.label}
                </span>
                <span className="font-mono text-[10px] text-[#57534E]">
                  {item.code}
                </span>
              </Link>
            );
          })}
        </nav>
      </div>
    </aside>
  );
}
