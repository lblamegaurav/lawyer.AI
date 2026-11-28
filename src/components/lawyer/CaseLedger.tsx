"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Briefcase,
  Building2,
  FileText,
  Gavel,
  Laptop,
  LayoutGrid,
  List,
  MoreVertical,
  Scale,
  Search,
  Users,
} from "lucide-react";
import type {
  CaseShowcaseRecord,
  CaseShowcaseStatus,
} from "@/lib/auth/lawyer-session";
import { formatTabularDate } from "@/lib/ui/format";

export const CASE_STATUS_META: Record<
  CaseShowcaseStatus,
  { label: string; className: string; dotClass: string }
> = {
  new_inquiry: {
    label: "New Inquiry",
    className: "text-ink-brown bg-beige border-border-warm",
    dotClass: "bg-ink-brown",
  },
  active: {
    label: "Active",
    className: "text-amber-800 bg-amber-50 border-amber-200",
    dotClass: "bg-amber-500",
  },
  closed: {
    label: "Closed",
    className: "text-emerald-800 bg-emerald-50 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
};

function PracticeIcon({ area }: { area: string }) {
  const lower = area.toLowerCase();
  if (lower.includes("criminal")) return <Gavel className="h-4 w-4 text-ink-brown" />;
  if (lower.includes("real estate") || lower.includes("property"))
    return <Building2 className="h-4 w-4 text-ink-brown" />;
  if (lower.includes("corporate")) return <Briefcase className="h-4 w-4 text-ink-brown" />;
  if (lower.includes("family")) return <Users className="h-4 w-4 text-ink-brown" />;
  if (lower.includes("cyber")) return <Laptop className="h-4 w-4 text-ink-brown" />;
  if (lower.includes("tax")) return <FileText className="h-4 w-4 text-ink-brown" />;
  return <Scale className="h-4 w-4 text-ink-brown" />;
}

export function CaseLedger({ initialCases }: { initialCases: CaseShowcaseRecord[] }) {
  const router = useRouter();
  const [cases, setCases] = useState<CaseShowcaseRecord[]>(initialCases);
  const [filter, setFilter] = useState<"all" | CaseShowcaseStatus>("all");
  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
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

  const newArrivals = useMemo(
    () => visibleCases.filter((c) => c.status === "new_inquiry"),
    [visibleCases]
  );
  const existingCases = useMemo(
    () => visibleCases.filter((c) => c.status !== "new_inquiry"),
    [visibleCases]
  );

  function openCaseWorkspace(caseId: string) {
    setOpenMenuId(null);
    router.push(`/dashboard/cases/${caseId}`);
  }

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
          setCases((prev) => prev.map((c) => (c.id === caseId ? data.caseItem : c)));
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

  function renderCaseCard(item: CaseShowcaseRecord, highlighted = false) {
    const statusMeta = CASE_STATUS_META[item.status];
    const menuOpen = openMenuId === item.id;

    return (
      <div
        key={item.id}
        tabIndex={0}
        onClick={() => openCaseWorkspace(item.id)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openCaseWorkspace(item.id);
          }
        }}
        className={`group relative cursor-pointer rounded-xl border bg-surface-white p-5 shadow-sm transition-all flex flex-col justify-between ${
          highlighted
            ? "border-ink-brown/35 hover:border-ink-brown hover:shadow-md"
            : "border-border-warm hover:border-ink-brown/70 hover:shadow-md"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
              {statusMeta.label}
            </span>

            <div
              className="flex items-center gap-1.5"
              onClick={(e) => e.stopPropagation()}
            >
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                {formatTabularDate(item.received_at)}
              </span>
              <button
                type="button"
                disabled={updatingId === item.id}
                onClick={() => setOpenMenuId(menuOpen ? null : item.id)}
                aria-label={`Actions for ${item.title}`}
                className="rounded-md p-1 text-ink-muted hover:bg-beige hover:text-ink-black"
              >
                <MoreVertical className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {menuOpen && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute right-4 top-12 z-20 w-44 rounded-lg border border-border-warm bg-surface-white py-1 text-left shadow-md"
            >
              <button
                type="button"
                onClick={() => openCaseWorkspace(item.id)}
                className="block w-full px-3 py-1.5 text-xs font-medium text-ink-brown hover:bg-beige"
              >
                Open Case Workspace
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(item.id, "new_inquiry")}
                className="block w-full px-3 py-1.5 text-xs text-ink-brown hover:bg-beige/60"
              >
                Mark New Inquiry
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(item.id, "active")}
                className="block w-full px-3 py-1.5 text-xs text-amber-800 hover:bg-amber-50"
              >
                Mark Active
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange(item.id, "closed")}
                className="block w-full px-3 py-1.5 text-xs text-emerald-800 hover:bg-emerald-50"
              >
                Mark Closed
              </button>
            </div>
          )}

          <div className="flex items-center gap-2 mb-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-warm bg-beige/60">
              <PracticeIcon area={item.practice_area} />
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              {item.client_name} · {item.practice_area}
            </span>
          </div>

          <h3 className="text-base font-semibold leading-snug text-ink-black group-hover:text-ink-brown transition-colors line-clamp-2">
            {item.title}
          </h3>
        </div>

        <div className="mt-5 pt-3.5 border-t border-border-warm flex items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="rounded bg-beige px-2 py-0.5 font-mono text-[10px] font-medium text-ink-brown">
              {item.case_ref}
            </span>
            <span className="rounded bg-offwhite border border-border-warm px-2 py-0.5 text-[10px] text-ink-muted">
              {item.court_level}
            </span>
          </div>
          <span className="inline-flex items-center gap-1 font-medium text-ink-brown group-hover:translate-x-0.5 transition-transform">
            Open
            <ArrowRight className="h-3.5 w-3.5" />
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Top Visual Filter & View Switcher Strip */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-ink-black">
            Case Workspace Ledger
          </h1>
          <p className="text-xs text-ink-muted mt-0.5">
            Select any matter to open AI analysis, documents, and client messages.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "all", label: `All (${cases.length})` },
              {
                key: "new_inquiry",
                label: `New Inquiry (${cases.filter((c) => c.status === "new_inquiry").length})`,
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
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === pill.key
                  ? "border-ink-brown bg-ink-brown text-offwhite"
                  : "border-border-warm bg-beige text-ink-brown hover:bg-beige-dark"
              }`}
            >
              {pill.label}
            </button>
          ))}

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search client or case..."
              className="w-48 rounded-lg border border-border-warm bg-surface-white py-1.5 pl-8 pr-3 text-xs text-ink-black placeholder:text-ink-muted/70"
            />
          </div>

          <div className="inline-flex rounded-lg border border-border-warm bg-surface-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("cards")}
              aria-label="Card grid view"
              className={`rounded-md p-1.5 ${
                viewMode === "cards"
                  ? "bg-ink-brown text-offwhite"
                  : "text-ink-muted hover:text-ink-black"
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode("table")}
              aria-label="Table list view"
              className={`rounded-md p-1.5 ${
                viewMode === "table"
                  ? "bg-ink-brown text-offwhite"
                  : "text-ink-muted hover:text-ink-black"
              }`}
            >
              <List className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {visibleCases.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-10 text-center text-xs text-ink-muted">
          No matters match the current filter.
        </div>
      ) : viewMode === "cards" ? (
        <div className="space-y-10">
          {newArrivals.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink-black">
                  Newly Arrived Cases
                </h2>
                <span className="rounded-full border border-border-warm bg-beige px-3 py-1 text-xs font-medium text-ink-brown">
                  {newArrivals.length} New
                </span>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {newArrivals.map((c) => renderCaseCard(c, true))}
              </div>
            </section>
          )}

          {existingCases.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-ink-black">
                  Active &amp; Recent Cases
                </h2>
                <span className="rounded-full border border-border-warm bg-surface-white px-3 py-1 text-xs font-medium text-ink-muted">
                  {existingCases.length} Matters
                </span>
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {existingCases.map((c) => renderCaseCard(c, false))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-border-warm bg-surface-white shadow-sm overflow-visible">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-warm bg-beige/45">
                  <th className="px-5 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Case / Inquiry Title
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Practice Area
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Received Date
                  </th>
                  <th className="px-4 py-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Court Level
                  </th>
                  <th className="px-5 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-warm">
                {visibleCases.map((item) => {
                  const statusMeta = CASE_STATUS_META[item.status];
                  return (
                    <tr
                      key={item.id}
                      onClick={() => openCaseWorkspace(item.id)}
                      className="cursor-pointer transition-colors hover:bg-beige/40"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-start gap-3">
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border-warm bg-beige/60">
                            <PracticeIcon area={item.practice_area} />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-ink-black">
                              {item.title}
                            </div>
                            <div className="mt-0.5 text-xs text-ink-muted">
                              {item.client_name} ·{" "}
                              <span className="font-mono text-[11px]">
                                {item.case_ref}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs font-medium text-ink-black">
                        {item.practice_area}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-ink-muted">
                        {formatTabularDate(item.received_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-ink-muted">
                        {item.court_level}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${statusMeta.className}`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`}
                          />
                          {statusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
