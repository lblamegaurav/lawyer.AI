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
        <MicroLabel>CONSULTATION SCHEDULER</MicroLabel>
        <p className="mt-1 text-xs text-[#57534E]">
          Propose and confirm In-Person Chambers or Video consultation slots with{" "}
          {caseItem.client_name}.
        </p>
      </div>

      {/* Propose New Slot Card */}
      <form
        onSubmit={handlePropose}
        className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 space-y-3"
      >
        <MicroLabel>PROPOSE CONSULTATION SLOT</MicroLabel>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Agenda (e.g. Affidavit Verification & Briefing)"
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
          />
          <div className="flex gap-2">
            {(["In-Person Chambers", "Video Consultation"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className={`flex-1 rounded-[4px] border px-2.5 py-1.5 text-xs font-medium ${
                  mode === m
                    ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                    : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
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
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#18181B]"
          />
          <input
            type="text"
            required
            value={timeSlot}
            onChange={(e) => setTimeSlot(e.target.value)}
            placeholder="e.g. 04:00 PM – 04:45 PM"
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 font-mono text-xs text-[#18181B]"
          />
        </div>

        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Instructions or documents for client to carry..."
          className="w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs text-[#18181B]"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-[4px] bg-[#2B5B84] px-4 py-1.5 text-xs font-medium text-[#FFFFFF] hover:bg-[#22496A] disabled:opacity-50"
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
            className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 flex flex-col justify-between gap-3 sm:flex-row sm:items-center"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-2 py-0.5 text-[11px] font-medium text-[#18181B]">
                  {appt.mode === "Video Consultation" ? (
                    <Video className="h-3 w-3 text-[#2B5B84]" />
                  ) : (
                    <MapPin className="h-3 w-3 text-[#2B5B84]" />
                  )}
                  {appt.mode}
                </span>

                <span
                  className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    appt.status === "Confirmed"
                      ? "border-[#D7E3DB] bg-[#F0F5F1] text-[#2D5A3C]"
                      : appt.status === "Completed"
                      ? "border-[#E5E4E0] bg-[#F9F8F6] text-[#57534E]"
                      : "border-[#E8DEC8] bg-[#F8F4EC] text-[#7C5824]"
                  }`}
                >
                  {appt.status}
                </span>
              </div>

              <div className="text-sm font-semibold text-[#18181B]">
                {appt.title}
              </div>
              <div className="flex items-center gap-2 font-mono text-xs text-[#57534E]">
                <CalendarCheck2 className="h-3.5 w-3.5 text-[#2B5B84]" />
                {formatTabularDate(appt.date)} · {appt.timeSlot}
              </div>
              {appt.notes && (
                <p className="text-xs text-[#57534E]">{appt.notes}</p>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              {appt.status === "Proposed" && (
                <button
                  type="button"
                  onClick={() => void onUpdateStatus(appt.id, "Confirmed")}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-[#D7E3DB] bg-[#F0F5F1] px-3 py-1.5 text-xs font-medium text-[#2D5A3C] hover:bg-[#E4EFE8]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Confirm Slot
                </button>
              )}
              {appt.status !== "Completed" && (
                <button
                  type="button"
                  onClick={() => void onUpdateStatus(appt.id, "Completed")}
                  className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:bg-[#F9F8F6]"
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
