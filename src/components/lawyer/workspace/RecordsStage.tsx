"use client";

import { useState, type FormEvent } from "react";
import { FileCheck, Lock, Plus, Save } from "lucide-react";
import type { CaseRecordEntry, VakalatnamaStatus } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatTabularDate } from "@/lib/ui/format";

export function RecordsStage({
  vakalatnamaStatus,
  scratchpad,
  records,
  onSaveMeta,
  onAddRecord,
}: {
  vakalatnamaStatus: VakalatnamaStatus;
  scratchpad: string;
  records: CaseRecordEntry[];
  onSaveMeta: (status: VakalatnamaStatus, notes: string) => Promise<void>;
  onAddRecord: (entry: Omit<CaseRecordEntry, "id">) => Promise<void>;
}) {
  const [status, setStatus] = useState<VakalatnamaStatus>(
    vakalatnamaStatus ?? "Executed by Client"
  );
  const [notes, setNotes] = useState(scratchpad ?? "");
  const [savingMeta, setSavingMeta] = useState(false);

  const [showAdd, setShowAdd] = useState(false);
  const [category, setCategory] = useState<CaseRecordEntry["category"]>("Evidence Log");
  const [title, setTitle] = useState("");
  const [filingDate, setFilingDate] = useState("2026-11-28");
  const [referenceNo, setReferenceNo] = useState("");
  const [recordNotes, setRecordNotes] = useState("");
  const [savingRecord, setSavingRecord] = useState(false);

  async function handleSaveMeta() {
    setSavingMeta(true);
    try {
      await onSaveMeta(status, notes);
    } finally {
      setSavingMeta(false);
    }
  }

  async function handleAddSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !referenceNo.trim()) return;
    setSavingRecord(true);
    try {
      await onAddRecord({
        category,
        title: title.trim(),
        filingDate,
        referenceNo: referenceNo.trim(),
        notes: recordNotes.trim(),
      });
      setTitle("");
      setReferenceNo("");
      setRecordNotes("");
      setShowAdd(false);
    } finally {
      setSavingRecord(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-5 space-y-5">
      {/* Vakalatnama Status Strip */}
      <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileCheck className="h-4 w-4 text-[#2B5B84]" />
            <MicroLabel>VAKALATNAMA &amp; APPEARANCE STATUS</MicroLabel>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(["Not Filed", "Executed by Client", "Filed in Court"] as const).map(
              (opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStatus(opt)}
                  className={`rounded-[4px] border px-3 py-1 text-xs font-medium transition-colors ${
                    status === opt
                      ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                      : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E] hover:bg-[#F9F8F6]"
                  }`}
                >
                  {opt}
                </button>
              )
            )}
          </div>
        </div>
      </section>

      {/* Chronological Evidence Log & Filed Petitions */}
      <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]">
        <div className="flex items-center justify-between border-b border-[#E5E4E0] bg-[#F9F8F6] px-4 py-3">
          <div>
            <MicroLabel>EVIDENCE LOG &amp; FILED PETITIONS</MicroLabel>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2.5 py-1 text-xs font-medium text-[#18181B] hover:border-[#2B5B84] hover:text-[#2B5B84]"
          >
            <Plus className="h-3.5 w-3.5" />
            Log Filing / Evidence
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddSubmit}
            className="border-b border-[#E5E4E0] bg-[#EFF4F8]/40 p-4 space-y-3"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as CaseRecordEntry["category"])
                }
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
              >
                <option value="Evidence Log">Evidence Log</option>
                <option value="Filed Petition">Filed Petition</option>
                <option value="Statutory Notice">Statutory Notice</option>
                <option value="Annexure">Annexure</option>
              </select>
              <input
                type="text"
                required
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Filing / Exhibit Ref (e.g. ANNEX-B)"
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#18181B]"
              />
              <input
                type="date"
                required
                value={filingDate}
                onChange={(e) => setFilingDate(e.target.value)}
                className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#18181B]"
              />
            </div>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Document / Petition title..."
              className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
            />
            <textarea
              rows={2}
              value={recordNotes}
              onChange={(e) => setRecordNotes(e.target.value)}
              placeholder="Registry notes / relevancy..."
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
                disabled={savingRecord}
                className="rounded-[4px] bg-[#2B5B84] px-3.5 py-1.5 text-xs font-medium text-[#FFFFFF]"
              >
                {savingRecord ? "Saving..." : "Add Record"}
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-[#E5E4E0]">
          {records.map((rec) => (
            <div key={rec.id} className="p-4 flex flex-col gap-1.5 sm:flex-row sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-2 py-0.5 font-mono text-[10px] uppercase text-[#2B5B84]">
                    {rec.category}
                  </span>
                  <span className="font-mono text-[11px] font-medium text-[#57534E]">
                    {rec.referenceNo}
                  </span>
                </div>
                <div className="text-sm font-medium text-[#18181B]">{rec.title}</div>
                {rec.notes && (
                  <p className="text-xs leading-relaxed text-[#57534E]">{rec.notes}</p>
                )}
              </div>
              <div className="shrink-0 font-mono text-xs tabular-nums text-[#57534E]">
                {formatTabularDate(rec.filingDate)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Private Lawyer-Only Scratchpad Notes */}
      <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Lock className="h-3.5 w-3.5 text-[#7C5824]" />
            <MicroLabel>PRIVATE LAWYER SCRATCHPAD (COUNSEL EYES ONLY)</MicroLabel>
          </div>
          <button
            type="button"
            disabled={savingMeta}
            onClick={() => void handleSaveMeta()}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-3 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#22496A] disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {savingMeta ? "Saving..." : "Save Records & Notes"}
          </button>
        </div>

        <textarea
          rows={5}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Private courtroom points, witness contradictions, and strategy notes (never visible to client)..."
          className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3 text-sm leading-relaxed text-[#18181B]"
        />
      </section>
    </div>
  );
}
