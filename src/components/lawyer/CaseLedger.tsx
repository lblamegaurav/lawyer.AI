"use client";

import { useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  FileText,
  Gavel,
  Laptop,
  MoreVertical,
  Scale,
  Search,
  Shield,
  Users,
  X,
} from "lucide-react";
import type {
  CaseShowcaseRecord,
  CaseShowcaseStatus,
} from "@/lib/auth/lawyer-session";
import { MicroLabel } from "@/components/ui/MicroLabel";

const STATUS_META: Record<
  CaseShowcaseStatus,
  { label: string; className: string }
> = {
  new_inquiry: {
    label: "New Inquiry",
    className: "text-[#7C5824] bg-[#F8F4EC] border-[#E8DEC8]",
  },
  active: {
    label: "Active",
    className: "text-[#2D5A3C] bg-[#F0F5F1] border-[#D7E3DB]",
  },
  closed: {
    label: "Closed",
    className: "text-[#57534E] bg-[#F9F8F6] border-[#E5E4E0]",
  },
};

function PracticeIcon({ area }: { area: string }) {
  const lower = area.toLowerCase();
  if (lower.includes("criminal")) return <Gavel className="h-4 w-4 text-[#2B5B84]" />;
  if (lower.includes("real estate") || lower.includes("property"))
    return <Building2 className="h-4 w-4 text-[#2B5B84]" />;
  if (lower.includes("corporate")) return <Briefcase className="h-4 w-4 text-[#2B5B84]" />;
  if (lower.includes("family")) return <Users className="h-4 w-4 text-[#2B5B84]" />;
  if (lower.includes("cyber")) return <Laptop className="h-4 w-4 text-[#2B5B84]" />;
  if (lower.includes("tax")) return <FileText className="h-4 w-4 text-[#2B5B84]" />;
  return <Scale className="h-4 w-4 text-[#2B5B84]" />;
}

function formatDateTabular(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
}

export function CaseLedger({ initialCases }: { initialCases: CaseShowcaseRecord[] }) {
  const [cases, setCases] = useState<CaseShowcaseRecord[]>(initialCases);
  const [filter, setFilter] = useState<"all" | CaseShowcaseStatus>("all");
  const [query, setQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const visibleCases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...cases]
      .sort((a, b) => b.received_at.localeCompare(a.received_at))
      .filter((item) => {
        if (filter !== "all" && item.status !== filter) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.client_name.toLowerCase().includes(q) ||
          item.practice_area.toLowerCase().includes(q) ||
          item.court_level.toLowerCase().includes(q) ||
          item.case_ref.toLowerCase().includes(q)
        );
      });
  }, [cases, filter, query]);

  const selectedCase = useMemo(
    () => cases.find((c) => c.id === selectedCaseId) ?? null,
    [cases, selectedCaseId]
  );

  async function handleStatusChange(caseId: string, nextStatus: CaseShowcaseStatus) {
    setOpenMenuId(null);
    setUpdatingId(caseId);
    try {
      const res = await fetch(`/api/lawyer/cases/${caseId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.caseItem) {
          setCases((prev) =>
            prev.map((c) => (c.id === caseId ? data.caseItem : c))
          );
          return;
        }
      }
      setCases((prev) =>
        prev.map((c) => (c.id === caseId ? { ...c, status: nextStatus } : c))
      );
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Ledger Header Controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <MicroLabel>CASE LEDGER</MicroLabel>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-[#18181B]">
            Client Matters &amp; Inquiries
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `All (${cases.length})` },
              {
                key: "new_inquiry",
                label: `New (${cases.filter((c) => c.status === "new_inquiry").length})`,
              },
              {
                key: "active",
                label: `Active (${cases.filter((c) => c.status === "active").length})`,
              },
              {
                key: "closed",
                label: `Closed (${cases.filter((c) => c.status === "closed").length})`,
              },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilter(pill.key)}
              className={`rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === pill.key
                  ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                  : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
              }`}
            >
              {pill.label}
            </button>
          ))}

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-[#57534E]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search matters..."
              className="w-48 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-1.5 pl-8 pr-2.5 text-xs text-[#18181B] placeholder:text-[#A8A29E]"
            />
          </div>
        </div>
      </div>

      {/* NotebookLM-Style Horizontal Ledger */}
      <div className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] overflow-visible">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[#E5E4E0] bg-[#F9F8F6]">
                <th className="px-5 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Case / Inquiry Title
                </th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Practice Area
                </th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Received
                </th>
                <th className="px-4 py-3 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Court Level
                </th>
                <th className="px-5 py-3 text-right font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E4E0]">
              {visibleCases.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-5 py-10 text-center text-xs text-[#57534E]"
                  >
                    No matters match the current filter.
                  </td>
                </tr>
              ) : (
                visibleCases.map((item) => {
                  const statusMeta = STATUS_META[item.status];
                  const menuOpen = openMenuId === item.id;

                  return (
                    <tr
                      key={item.id}
                      onClick={() => {
                        setOpenMenuId(null);
                        setSelectedCaseId(item.id);
                      }}
                      className="cursor-pointer transition-colors hover:bg-[#EFF4F8]/70"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6]">
                            <PracticeIcon area={item.practice_area} />
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[#18181B] leading-snug">
                              {item.title}
                            </div>
                            <div className="mt-0.5 flex items-center gap-2 text-xs text-[#57534E]">
                              <span>{item.client_name}</span>
                              <span>·</span>
                              <span className="font-mono text-[11px]">
                                {item.case_ref}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-[#18181B]">
                        {item.practice_area}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs tabular-nums text-[#57534E]">
                        {formatDateTabular(item.received_at)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-[#57534E]">
                        {item.court_level}
                      </td>

                      <td
                        className="relative whitespace-nowrap px-5 py-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`inline-flex items-center rounded-[4px] border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.06em] ${statusMeta.className}`}
                          >
                            {statusMeta.label}
                          </span>

                          <button
                            type="button"
                            disabled={updatingId === item.id}
                            onClick={() =>
                              setOpenMenuId(menuOpen ? null : item.id)
                            }
                            aria-label={`Actions for ${item.title}`}
                            className="rounded-[4px] p-1 text-[#57534E] hover:bg-[#FFFFFF] hover:text-[#18181B]"
                          >
                            <MoreVertical className="h-4 w-4" />
                          </button>
                        </div>

                        {menuOpen && (
                          <div className="absolute right-5 top-11 z-20 w-44 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-1 text-left">
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setSelectedCaseId(item.id);
                              }}
                              className="block w-full px-3 py-1.5 text-xs text-[#18181B] hover:bg-[#EFF4F8]"
                            >
                              View Case Brief
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleStatusChange(item.id, "new_inquiry")
                              }
                              className="block w-full px-3 py-1.5 text-xs text-[#7C5824] hover:bg-[#F8F4EC]"
                            >
                              Mark New Inquiry
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, "active")}
                              className="block w-full px-3 py-1.5 text-xs text-[#2D5A3C] hover:bg-[#F0F5F1]"
                            >
                              Mark Active
                            </button>
                            <button
                              type="button"
                              onClick={() => handleStatusChange(item.id, "closed")}
                              className="block w-full px-3 py-1.5 text-xs text-[#57534E] hover:bg-[#F9F8F6]"
                            >
                              Mark Closed
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-Over Case Brief Drawer */}
      {selectedCase && (
        <div
          className="fixed inset-0 z-40 flex justify-end bg-[#18181B]/20"
          onClick={() => setSelectedCaseId(null)}
        >
          <aside
            className="h-full w-full max-w-lg border-l border-[#E5E4E0] bg-[#FFFFFF] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#E5E4E0] bg-[#F9F8F6] px-6 py-5">
              <div>
                <div className="flex items-center gap-2">
                  <MicroLabel>{selectedCase.case_ref}</MicroLabel>
                  <span
                    className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] font-medium uppercase ${
                      STATUS_META[selectedCase.status].className
                    }`}
                  >
                    {STATUS_META[selectedCase.status].label}
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-[#18181B]">
                  {selectedCase.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCaseId(null)}
                aria-label="Close case brief"
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F9F8F6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              <dl className="grid grid-cols-2 gap-4 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4 text-xs">
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                    CLIENT
                  </dt>
                  <dd className="mt-1 font-medium text-[#18181B]">
                    {selectedCase.client_name}
                  </dd>
                  <dd className="text-[11px] text-[#57534E]">
                    {selectedCase.client_city}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                    RECEIVED
                  </dt>
                  <dd className="mt-1 font-mono text-[#18181B]">
                    {formatDateTabular(selectedCase.received_at)}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                    PRACTICE AREA
                  </dt>
                  <dd className="mt-1 font-medium text-[#18181B]">
                    {selectedCase.practice_area}
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                    COURT LEVEL
                  </dt>
                  <dd className="mt-1 font-medium text-[#18181B]">
                    {selectedCase.court_level}
                  </dd>
                </div>
              </dl>

              <div className="space-y-2">
                <MicroLabel>CASE BRIEF SUMMARY</MicroLabel>
                <p className="text-sm leading-relaxed text-[#18181B]">
                  {selectedCase.summary}
                </p>
              </div>

              {selectedCase.key_facts.length > 0 && (
                <div className="space-y-2">
                  <MicroLabel>KEY FACTS</MicroLabel>
                  <ul className="space-y-2">
                    {selectedCase.key_facts.map((fact, idx) => (
                      <li
                        key={idx}
                        className="flex items-start gap-2 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-3 py-2 text-xs text-[#18181B]"
                      >
                        <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2B5B84]" />
                        <span>{fact}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="border-t border-[#E5E4E0] pt-4 space-y-2.5">
                <MicroLabel>MATTER STATUS</MicroLabel>
                <div className="flex flex-wrap gap-2">
                  {(["new_inquiry", "active", "closed"] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      disabled={updatingId === selectedCase.id}
                      onClick={() => handleStatusChange(selectedCase.id, st)}
                      className={`rounded-[4px] border px-3 py-1.5 text-xs font-medium transition-colors ${
                        selectedCase.status === st
                          ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                          : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                      }`}
                    >
                      {STATUS_META[st].label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
