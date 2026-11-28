"use client";

import { useState, type FormEvent } from "react";
import { Download, Gavel, Plus } from "lucide-react";
import type { CaseResultEntry } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatTabularDate } from "@/lib/ui/format";

export function ResultsStage({
  caseId,
  results,
  onAddResult,
}: {
  caseId: string;
  results: CaseResultEntry[];
  onAddResult: (entry: Omit<CaseResultEntry, "id">) => Promise<void>;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [orderTitle, setOrderTitle] = useState("");
  const [courtName, setCourtName] = useState("");
  const [bench, setBench] = useState("");
  const [orderDate, setOrderDate] = useState("2026-11-28");
  const [outcome, setOutcome] = useState<CaseResultEntry["outcome"]>("Interim Stay");
  const [summary, setSummary] = useState("");
  const [operativeOrder, setOperativeOrder] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!orderTitle.trim() || !courtName.trim() || !operativeOrder.trim()) return;
    setSaving(true);
    try {
      await onAddResult({
        orderTitle: orderTitle.trim(),
        courtName: courtName.trim(),
        bench: bench.trim() || "Division Bench",
        orderDate,
        outcome,
        summary: summary.trim() || orderTitle.trim(),
        operativeOrder: operativeOrder.trim(),
      });
      setOrderTitle("");
      setCourtName("");
      setBench("");
      setSummary("");
      setOperativeOrder("");
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-5 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <MicroLabel>COURT ORDERS &amp; RULINGS</MicroLabel>
          <p className="mt-1 text-xs text-[#6e5d53]">
            Orders, bail/stay outcomes, and downloadable copies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#14110f] hover:border-[#2c1e16] hover:text-[#2c1e16]"
        >
          <Plus className="h-3.5 w-3.5" />
          Record Court Order
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={orderTitle}
              onChange={(e) => setOrderTitle(e.target.value)}
              placeholder="Order Title (e.g. Ad-Interim Protection Order)"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            />
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as CaseResultEntry["outcome"])}
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            >
              <option value="Interim Stay">Interim Stay</option>
              <option value="Bail / Protection Granted">Bail / Protection Granted</option>
              <option value="Relief Granted">Relief Granted</option>
              <option value="Directions Issued">Directions Issued</option>
              <option value="Decree / Disposal">Decree / Disposal</option>
              <option value="Notice Issued">Notice Issued</option>
            </select>
            <input
              type="text"
              required
              value={courtName}
              onChange={(e) => setCourtName(e.target.value)}
              placeholder="Court / Tribunal Name"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={bench}
                onChange={(e) => setBench(e.target.value)}
                placeholder="Bench / Coram"
                className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
              />
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 font-mono text-xs text-[#14110f]"
              />
            </div>
          </div>

          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Concise ruling summary..."
            className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
          />

          <textarea
            rows={3}
            required
            value={operativeOrder}
            onChange={(e) => setOperativeOrder(e.target.value)}
            placeholder="Operative paragraph of court order..."
            className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#6e5d53]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#2c1e16] px-3.5 py-1.5 text-xs font-medium text-[#ffffff]"
            >
              {saving ? "Saving..." : "Save Order"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {results.map((resItem) => (
          <article
            key={resItem.id}
            className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#166534]">
                    <Gavel className="h-3 w-3" />
                    {resItem.outcome}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#6e5d53]">
                    {formatTabularDate(resItem.orderDate)}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-[#14110f]">
                  {resItem.orderTitle}
                </h3>
                <p className="text-xs text-[#6e5d53]">
                  {resItem.courtName} · {resItem.bench}
                </p>
              </div>

              <a
                href={`/api/lawyer/cases/${caseId}/results/${resItem.id}/download`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#2c1e16] hover:border-[#2c1e16] hover:bg-[#f2ede4]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Order Copy
              </a>
            </div>

            <p className="text-xs leading-relaxed text-[#6e5d53]">{resItem.summary}</p>

            <div className="rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-3 text-xs leading-relaxed text-[#14110f]">
              {resItem.operativeOrder}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
