"use client";

import { useState, type FormEvent } from "react";
import { CalendarClock, CheckSquare, Plus, Square } from "lucide-react";
import type { CaseHearingEntry } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatTabularDate } from "@/lib/ui/format";

export function HearingsStage({
  hearings,
  onAddHearing,
  onToggleActionDone,
}: {
  hearings: CaseHearingEntry[];
  onAddHearing: (
    entry: Omit<CaseHearingEntry, "id" | "actionDone" | "status">
  ) => Promise<void>;
  onToggleActionDone: (hearingId: string, nextDone: boolean) => Promise<void>;
}) {
  const [showAdd, setShowAdd] = useState(false);
  const [date, setDate] = useState("2026-12-12");
  const [time, setTime] = useState("10:30 AM");
  const [courtRoom, setCourtRoom] = useState("");
  const [bench, setBench] = useState("");
  const [stage, setStage] = useState("");
  const [actionItem, setActionItem] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!courtRoom.trim() || !bench.trim() || !stage.trim()) return;
    setSaving(true);
    try {
      await onAddHearing({
        date,
        time: time.trim() || "10:30 AM",
        courtRoom: courtRoom.trim(),
        bench: bench.trim(),
        stage: stage.trim(),
        actionItem: actionItem.trim(),
      });
      setCourtRoom("");
      setBench("");
      setStage("");
      setActionItem("");
      setShowAdd(false);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-5 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <MicroLabel>HEARINGS &amp; COURT DATES</MicroLabel>
          <p className="mt-1 text-xs text-[#6e5d53]">
            Hearing schedule, bench details, and next-date tasks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(!showAdd)}
          className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#14110f] hover:border-[#2c1e16] hover:text-[#2c1e16]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Hearing Date
        </button>
      </div>

      {showAdd && (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 font-mono text-xs text-[#14110f]"
            />
            <input
              type="text"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
              placeholder="10:30 AM"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 font-mono text-xs text-[#14110f]"
            />
            <input
              type="text"
              required
              value={courtRoom}
              onChange={(e) => setCourtRoom(e.target.value)}
              placeholder="Court Room No. (e.g. Court No. 24)"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={bench}
              onChange={(e) => setBench(e.target.value)}
              placeholder="Bench / Presiding Judge"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            />
            <input
              type="text"
              required
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              placeholder="Stage of Case (e.g. Arguments on Stay)"
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
            />
          </div>
          <input
            type="text"
            value={actionItem}
            onChange={(e) => setActionItem(e.target.value)}
            placeholder="Next-date preparation / compliance item..."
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
              {saving ? "Adding..." : "Save Hearing"}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-3">
        {hearings.map((h) => (
          <article
            key={h.id}
            className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <CalendarClock className="h-4 w-4 text-[#2c1e16]" />
                <span className="font-mono text-xs font-semibold tabular-nums text-[#14110f]">
                  {formatTabularDate(h.date)} · {h.time}
                </span>
                <span className="font-mono text-[11px] text-[#6e5d53]">
                  {h.courtRoom}
                </span>
              </div>

              <span
                className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] uppercase ${
                  h.status === "Upcoming"
                    ? "border-[#dfd7ca] bg-[#f2ede4] text-[#2c1e16]"
                    : "border-[#a7f3d0] bg-[#ecfdf5] text-[#166534]"
                }`}
              >
                {h.status}
              </span>
            </div>

            <div>
              <div className="text-sm font-semibold text-[#14110f]">{h.stage}</div>
              <div className="text-xs text-[#6e5d53]">{h.bench}</div>
            </div>

            {h.actionItem && (
              <button
                type="button"
                onClick={() => void onToggleActionDone(h.id, !h.actionDone)}
                className="flex w-full items-start gap-2 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-2 text-left text-xs text-[#14110f] hover:border-[#2c1e16]"
              >
                {h.actionDone ? (
                  <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                ) : (
                  <Square className="mt-0.5 h-4 w-4 shrink-0 text-[#6e5d53]" />
                )}
                <span className={h.actionDone ? "line-through text-[#6e5d53]" : ""}>
                  {h.actionItem}
                </span>
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
