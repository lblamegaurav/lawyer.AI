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
import { navigateAfterSessionChange } from "@/lib/ui/format";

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
    navigateAfterSessionChange("/admin");
  }

  const selectedLawyer = lawyers.find((l) => l.id === selectedId) ?? null;

  return (
    <div className="min-h-screen flex flex-col bg-[#faf8f5]">
      {/* Isolated Admin Top Bar */}
      <header className="border-b border-[#dfd7ca] bg-[#ffffff]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#dfd7ca] bg-[#f2ede4] text-[#2c1e16]">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-semibold text-[#14110f]">
                Registry Verification Console
              </div>
              <div className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#6e5d53]">
                ISOLATED ADMIN TERMINAL · 30M IDLE SESSION
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden font-mono text-xs text-[#6e5d53] sm:inline">
              {adminEmail}
            </span>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#14110f] hover:bg-[#faf8f5]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#6e5d53]" />
              Lock Session
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-6 py-8 space-y-6">
        {/* Top Summary Strip */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-4">
            <MicroLabel>PENDING REVIEW</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#2c1e16]">
              {metrics.pending}
            </div>
            <div className="mt-1 text-xs text-[#6e5d53]">Oldest first queue</div>
          </div>

          <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-4">
            <MicroLabel>ACTIVE LAWYERS</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#166534]">
              {metrics.active}
            </div>
            <div className="mt-1 text-xs text-[#6e5d53]">Verified Bar members</div>
          </div>

          <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-4">
            <MicroLabel>REJECTED APPLICATIONS</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#991b1b]">
              {metrics.rejected}
            </div>
            <div className="mt-1 text-xs text-[#6e5d53]">Awaiting resubmission</div>
          </div>

          <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-4">
            <MicroLabel>SUSPENDED</MicroLabel>
            <div className="mt-2 font-mono text-2xl font-semibold text-[#14110f]">
              {metrics.suspended}
            </div>
            <div className="mt-1 text-xs text-[#6e5d53]">Access revoked</div>
          </div>
        </section>

        {banner && (
          <div className="flex items-center justify-between rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-4 py-3 text-xs text-[#166534]">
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
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 lg:flex-row lg:items-center">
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
                className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                  tab === item.key
                    ? "border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16]"
                    : "border-[#dfd7ca] bg-[#ffffff] text-[#6e5d53] hover:bg-[#faf8f5]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#6e5d53]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Name, State, or Bar ID..."
              className="w-full rounded-lg border border-[#dfd7ca] bg-[#faf8f5] py-2 pl-9 pr-3 text-xs text-[#14110f] placeholder:text-[#6e5d53]"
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
            } rounded-xl border border-[#dfd7ca] bg-[#ffffff] overflow-hidden`}
          >
            <div className="border-b border-[#dfd7ca] bg-[#faf8f5] px-4 py-3 flex items-center justify-between">
              <MicroLabel>
                {tab === "pending"
                  ? "PENDING QUEUE (OLDEST FIRST)"
                  : `${tab.toUpperCase()} REGISTRY`}
              </MicroLabel>
              <span className="font-mono text-[10px] text-[#6e5d53]">
                {lawyers.length} RECORD(S)
              </span>
            </div>

            {loading ? (
              <div className="p-8 text-center font-mono text-xs uppercase text-[#6e5d53]">
                LOADING RECORDS...
              </div>
            ) : error ? (
              <div className="p-6 text-xs text-[#991b1b]">{error}</div>
            ) : lawyers.length === 0 ? (
              <div className="p-10 text-center text-xs text-[#6e5d53]">
                No applications found in this view.
              </div>
            ) : (
              <ul className="divide-y divide-[#dfd7ca]">
                {lawyers.map((item) => {
                  const isSelected = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`w-full px-5 py-4 text-left transition-colors ${
                          isSelected ? "bg-[#f2ede4]" : "hover:bg-[#faf8f5]"
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#14110f]">
                                {item.users.full_name}
                              </span>
                              {item.resubmission_count > 0 && (
                                <span className="rounded-lg border border-[#2c1e16]/40 bg-[#f2ede4] px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2c1e16]">
                                  RESUBMIT #{item.resubmission_count}
                                </span>
                              )}
                            </div>
                            <div className="mt-1 font-mono text-xs text-[#14110f]">
                              {item.bar_enrollment_number}
                            </div>
                            <div className="mt-0.5 text-xs text-[#6e5d53]">
                              {item.state_bar_council} · COP {item.cop_number}
                            </div>
                          </div>

                          <div className="flex flex-col items-end gap-1.5">
                            <StatusBadge status={item.verification_status} />
                            <span className="font-mono text-[10px] text-[#6e5d53]">
                              {new Date(item.created_at).toLocaleDateString("en-IN", {
                                day: "2-digit",
                                month: "short",
                                year: "numeric",
                              })}
                            </span>
                          </div>
                        </div>

                        {tab === "rejected" && item.rejection_reason && (
                          <div className="mt-2.5 rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">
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
