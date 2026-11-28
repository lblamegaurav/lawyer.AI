"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Search, ShieldCheck } from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  VerificationInspector,
  type AdminLawyerRow,
} from "@/components/admin/VerificationInspector";

type TabKey = "pending" | "active" | "rejected" | "suspended";

interface Metrics {
  pending: number;
  active: number;
  rejected: number;
  suspended: number;
}

export function AdminDashboardClient({ adminEmail }: { adminEmail: string }) {
  const router = useRouter();

  const [tab, setTab] = useState<TabKey>("pending");
  const [search, setSearch] = useState("");
  const [metrics, setMetrics] = useState<Metrics>({
    pending: 0,
    active: 0,
    rejected: 0,
    suspended: 0,
  });
  const [lawyers, setLawyers] = useState<AdminLawyerRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ status: tab });
      if (search.trim()) params.set("q", search.trim());

      const res = await fetch(`/api/admin/lawyers?${params.toString()}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        router.push("/admin");
        return;
      }
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to fetch verification queue.");
        return;
      }

      setMetrics(
        data.metrics ?? { pending: 0, active: 0, rejected: 0, suspended: 0 }
      );
      setLawyers(data.lawyers ?? []);
    } catch {
      setError("Network error retrieving verification records.");
    } finally {
      setLoading(false);
    }
  }, [tab, search, router]);

  useEffect(() => {
    const handle = setTimeout(() => {
      loadQueue();
    }, 180);
    return () => clearTimeout(handle);
  }, [loadQueue]);

  async function handleLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.push("/admin");
    router.refresh();
  }

  const selectedLawyer = lawyers.find((l) => l.id === selectedId) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#F9F8F6]">
      {/* Isolated Admin Top Bar */}
      <header className="border-b border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] text-[#2B5B84]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#18181B]">
                Registry Verification Console
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#57534E]">
                ISOLATED ADMIN TERMINAL · 30M IDLE SESSION
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-xs text-[#57534E] sm:inline">
              {adminEmail}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F9F8F6]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#57534E]" />
              Lock Session
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8 space-y-6">
        {/* Top Summary Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
            <MicroLabel>PENDING REVIEW</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#7C5824]">
              {metrics.pending}
            </div>
            <div className="mt-1 text-xs text-[#57534E]">Oldest first queue</div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
            <MicroLabel>ACTIVE LAWYERS</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#2D5A3C]">
              {metrics.active}
            </div>
            <div className="mt-1 text-xs text-[#57534E]">Verified Bar members</div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
            <MicroLabel>REJECTED APPLICATIONS</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#8C3B32]">
              {metrics.rejected}
            </div>
            <div className="mt-1 text-xs text-[#57534E]">Awaiting resubmission</div>
          </div>

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4">
            <MicroLabel>SUSPENDED</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#18181B]">
              {metrics.suspended}
            </div>
            <div className="mt-1 text-xs text-[#57534E]">Access revoked</div>
          </div>
        </section>

        {banner && (
          <div className="flex items-center justify-between rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-4 py-3 text-xs text-[#2D5A3C]">
            <span>{banner}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="font-mono text-[10px] uppercase underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Segmented Tabs + Instant Search */}
        <section className="flex flex-col justify-between gap-4 rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: "pending", label: `Pending Review (${metrics.pending})` },
                { key: "active", label: `Active Lawyers (${metrics.active})` },
                { key: "rejected", label: `Rejected (${metrics.rejected})` },
                { key: "suspended", label: `Suspended (${metrics.suspended})` },
              ] as const
            ).map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setTab(item.key);
                  setSelectedId(null);
                }}
                className={`rounded-[4px] border px-3.5 py-2 text-xs font-medium transition-colors ${
                  tab === item.key
                    ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                    : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#57534E]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name, State, or Bar ID..."
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] py-2 pl-9 pr-3 text-xs text-[#18181B] placeholder:text-[#A8A29E]"
            />
          </div>
        </section>

        {/* Split-Pane Queue + Inspector */}
        <section
          className={`grid grid-cols-1 gap-6 ${
            selectedLawyer ? "lg:grid-cols-12" : ""
          }`}
        >
          <div
            className={`${
              selectedLawyer ? "lg:col-span-5" : ""
            } rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] overflow-hidden`}
          >
            <div className="border-b border-[#E5E4E0] bg-[#F9F8F6] px-4 py-3 flex items-center justify-between">
              <MicroLabel>
                {tab === "pending"
                  ? "PENDING QUEUE (OLDEST FIRST)"
                  : `${tab.toUpperCase()} REGISTRY`}
              </MicroLabel>
              <span className="font-mono text-[10px] text-[#57534E]">
                {lawyers.length} RECORD(S)
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center font-mono text-xs uppercase text-[#57534E]">
                LOADING RECORDS...
              </div>
            ) : error ? (
              <div className="p-6 text-xs text-[#8C3B32]">{error}</div>
            ) : lawyers.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#57534E]">
                No applications found in this view.
              </div>
            ) : (
              <ul className="divide-y divide-[#E5E4E0]">
                {lawyers.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full px-5 py-4 text-left transition-colors ${
                          isSelected ? "bg-[#EFF4F8]" : "hover:bg-[#F9F8F6]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#18181B]">
                                {item.users.full_name}
                              </span>
                              {item.resubmission_count > 0 && (
                                <span className="rounded-[4px] border border-[#2B5B84]/40 bg-[#EFF4F8] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2B5B84]">
                                  RESUBMIT #{item.resubmission_count}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-mono text-xs text-[#18181B]">
                              {item.bar_enrollment_number}
                            </div>
                            <div className="mt-0.5 text-xs text-[#57534E]">
                              {item.state_bar_council} · COP {item.cop_number}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5">
                            <StatusBadge status={item.verification_status} />
                            <span className="font-mono text-[10px] text-[#57534E]">
                              {new Date(item.created_at).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                        </div>

                        {tab === "rejected" && item.rejection_reason && (
                          <div className="mt-2.5 rounded-[4px] border border-[#EAD5D2] bg-[#F9F1F0] px-3 py-2 text-xs text-[#8C3B32]">
                            <span className="font-mono text-[10px] uppercase">
                              REASON:{" "}
                            </span>
                            {item.rejection_reason}
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {selectedLawyer && (
            <div className="lg:col-span-7">
              <VerificationInspector
                key={selectedLawyer.id}
                lawyer={selectedLawyer}
                onClose={() => setSelectedId(null)}
                onActionCompleted={(msg) => {
                  setBanner(msg);
                  setSelectedId(null);
                  loadQueue();
                }}
              />
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
