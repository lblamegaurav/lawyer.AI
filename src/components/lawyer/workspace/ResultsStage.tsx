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
          <MicroLabel>COURT ORDERS, INTERIM RULINGS &amp; OUTCOMES</MicroLabel>
          <p className="mt-1 text-xs text-[#57534E]">
            Certified transcripts, bail/stay outcomes, and downloadable order copies.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#18181B] hover:border-[#2B5B84] hover:text-[#2B5B84]"
        >
          <Plus className="h-3.5 w-3.5" />
          Record Court Order
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleAdd}
          className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={orderTitle}
              onChange={(e) => setOrderTitle(e.target.value)}
              placeholder="Order Title (e.g. Ad-Interim Protection Order)"
              className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
            />
            <select
              value={outcome}
              onChange={(e) => setOutcome(e.target.value as CaseResultEntry["outcome"])}
              className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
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
              className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={bench}
                onChange={(e) => setBench(e.target.value)}
                placeholder="Bench / Coram"
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
              />
              <input
                type="date"
                required
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#18181B]"
              />
            </div>
          </div>

          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="Concise ruling summary..."
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
          />

          <textarea
            rows={3}
            required
            value={operativeOrder}
            onChange={(e) => setOperativeOrder(e.target.value)}
            placeholder="Operative paragraph of court order..."
            className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAdd(false)}
              className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#57534E]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[4px] bg-[#2B5B84] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF]"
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
            className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-5 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-2 py-0.5 font-mono text-[10px] font-medium uppercase text-[#2D5A3C]">
                    <Gavel className="h-3 w-3" />
                    {resItem.outcome}
                  </span>
                  <span className="font-mono text-[11px] tabular-nums text-[#57534E]">
                    {formatTabularDate(resItem.orderDate)}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-semibold text-[#18181B]">
                  {resItem.orderTitle}
                </h3>
                <p className="text-xs text-[#57534E]">
                  {resItem.courtName} · {resItem.bench}
                </p>
              </div>

              <a
                href={`/api/lawyer/cases/${caseId}/results/${resItem.id}/download`}
                className="inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-3 py-1.5 text-xs font-medium text-[#2B5B84] hover:border-[#2B5B84] hover:bg-[#EFF4F8]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Order Copy
              </a>
            </div>

            <p className="text-xs leading-relaxed text-[#57534E]">{resItem.summary}</p>

            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3 text-xs leading-relaxed text-[#18181B]">
              {resItem.operativeOrder}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
