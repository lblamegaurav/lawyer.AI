"use client";

import { useState, type FormEvent } from "react";
import { CalendarCheck2, Check, MapPin, Plus, Video } from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseAppointmentEntry } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatTabularDate } from "@/lib/ui/format";

export function AppointmentsStage({
  caseItem,
  appointments,
  onAddAppointment,
  onUpdateStatus,
}: {
  caseItem: CaseShowcaseRecord;
  appointments: CaseAppointmentEntry[];
  onAddAppointment: (
    entry: Omit<CaseAppointmentEntry, "id" | "status">
  ) => Promise<void>;
  onUpdateStatus: (
    appointmentId: string,
    status: CaseAppointmentEntry["status"]
  ) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("2026-12-05");
  const [timeSlot, setTimeSlot] = useState("11:30 AM – 12:15 PM");
  const [mode, setMode] = useState<CaseAppointmentEntry["mode"]>(
    "Video Consultation"
  );
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handlePropose(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    setSubmitting(true);
    try {
      await onAddAppointment({
        title: title.trim(),
        date,
        timeSlot: timeSlot.trim() || "11:30 AM – 12:15 PM",
        mode,
        notes: notes.trim(),
      });
      setTitle("");
      setNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto px-5 py-5 space-y-5">
      <div>
        <MicroLabel>SCHEDULE APPOINTMENTS</MicroLabel>
        <p className="mt-1 text-xs text-[#6e5d53]">
          Propose or confirm consultation slots with {caseItem.client_name}.
        </p>
      </div>

      {/* Propose New Slot Card */}
      <form
        onSubmit={handlePropose}
        className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3"
      >
        <MicroLabel>PROPOSE CONSULTATION SLOT</MicroLabel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Agenda (e.g. Affidavit Verification & Briefing)"
            className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
          />
          <div className="flex gap-2">
            {(["In-Person Chambers", "Video Consultation"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                  mode === m
                    ? "border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16]"
                    : "border-[#dfd7ca] bg-[#ffffff] text-[#6e5d53]"
                }`}
              >
                {m}
              </button>
            ))}
          </div>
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
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            placeholder="e.g. 04:00 PM – 04:45 PM"
            className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 font-mono text-xs text-[#14110f]"
          />
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Instructions or documents for client to carry..."
          className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs text-[#14110f]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#2c1e16] px-4 py-1.5 text-xs font-medium text-[#ffffff] hover:bg-[#261811] disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" />
            {submitting ? "Scheduling..." : "Propose Consultation Slot"}
          </button>
        </div>
      </form>

      {/* Scheduled List */}
      <div className="space-y-3">
        {appointments.map((appt) => (
          <article
            key={appt.id}
            className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2 py-0.5 text-[11px] font-medium text-[#14110f]">
                  {appt.mode === "Video Consultation" ? (
                    <Video className="h-3 w-3 text-[#2c1e16]" />
                  ) : (
                    <MapPin className="h-3 w-3 text-[#2c1e16]" />
                  )}
                  {appt.mode}
                </span>

                <span
                  className={`rounded-lg border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    appt.status === "Confirmed"
                      ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#166534]"
                      : appt.status === "Reschedule Requested"
                      ? "border-amber-200 bg-amber-50 text-amber-800"
                      : appt.status === "Cancelled"
                      ? "border-red-200 bg-red-50 text-red-800"
                      : appt.status === "Completed"
                      ? "border-[#dfd7ca] bg-[#faf8f5] text-[#6e5d53]"
                      : "border-[#dfd7ca] bg-[#f2ede4] text-[#2c1e16]"
                  }`}
                >
                  {appt.status}
                </span>
              </div>

              <div className="text-sm font-semibold text-[#14110f]">
                {appt.title}
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#6e5d53]">
                <CalendarCheck2 className="h-3.5 w-3.5 text-[#2c1e16]" />
                {formatTabularDate(appt.date)} · {appt.timeSlot}
              </div>
              {appt.notes && (
                <p className="text-xs text-[#6e5d53]">{appt.notes}</p>
              )}
              {appt.rescheduleNote && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] text-amber-900">
                  Client note: {appt.rescheduleNote}
                </p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              {(appt.status === "Proposed" ||
                appt.status === "Reschedule Requested") && (
                <button
                  type="button"
                  onClick={() => void onUpdateStatus(appt.id, "Confirmed")}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#a7f3d0] bg-[#ecfdf5] px-3 py-1.5 text-xs font-medium text-[#166534] hover:bg-[#d1fae5]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Confirm Slot
                </button>
              )}
              {appt.status !== "Completed" && (
                <button
                  type="button"
                  onClick={() => void onUpdateStatus(appt.id, "Completed")}
                  className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-1.5 text-xs font-medium text-[#6e5d53] hover:bg-[#faf8f5]"
                >
                  Mark Completed
                </button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
