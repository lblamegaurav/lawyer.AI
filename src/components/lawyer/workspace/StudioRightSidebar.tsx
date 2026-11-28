"use client";

import { useState } from "react";
import {
  CalendarCheck2,
  CalendarClock,
  FileStack,
  Gavel,
  MessageSquare,
  MoreVertical,
  PanelRightClose,
  Sparkles,
} from "lucide-react";
import type {
  CaseAppointmentEntry,
  CaseHearingEntry,
  CaseSavedOutput,
  CaseWorkspaceTool,
} from "@/lib/cases/types";
import { WORKSPACE_TOOLS } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatAdvocateDisplayName, formatTabularDate, getLawyerInitials } from "@/lib/ui/format";

function ToolIcon({ tool }: { tool: CaseWorkspaceTool }) {
  switch (tool) {
    case "ai_talk":
      return <Sparkles className="h-4 w-4 shrink-0" />;
    case "direct_talk":
      return <MessageSquare className="h-4 w-4 shrink-0" />;
    case "records":
      return <FileStack className="h-4 w-4 shrink-0" />;
    case "results":
      return <Gavel className="h-4 w-4 shrink-0" />;
    case "hearings":
      return <CalendarClock className="h-4 w-4 shrink-0" />;
    case "appointments":
      return <CalendarCheck2 className="h-4 w-4 shrink-0" />;
  }
}

export function StudioRightSidebar({
  lawyerName,
  barEnrollmentNumber,
  avatarUrl,
  avatarLoadError,
  onAvatarLoadError,
  onOpenProfileModal,
  activeTool,
  onSelectTool,
  savedOutputs,
  hearings,
  appointments,
  onDeleteOutput,
  onCopyOutput,
  onConfirmAppointment,
  onCollapse,
}: {
  lawyerName: string;
  barEnrollmentNumber: string;
  avatarUrl: string | null;
  avatarLoadError: boolean;
  onAvatarLoadError: () => void;
  onOpenProfileModal: () => void;
  activeTool: CaseWorkspaceTool;
  onSelectTool: (tool: CaseWorkspaceTool) => void;
  savedOutputs: CaseSavedOutput[];
  hearings: CaseHearingEntry[];
  appointments: CaseAppointmentEntry[];
  onDeleteOutput: (outputId: string) => void;
  onCopyOutput: (text: string) => void;
  onConfirmAppointment: (appointmentId: string) => void;
  onCollapse: () => void;
}) {
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null);
  const displayName = formatAdvocateDisplayName(lawyerName);

  const nextHearing = hearings.find((h) => h.status === "Upcoming") ?? hearings[0] ?? null;
  const nextAppointment =
    appointments.find((a) => a.status !== "Completed") ?? appointments[0] ?? null;

  return (
    <div className="flex h-full flex-col bg-[#F9F8F6]">
      {/* Top Strip: Verified Snippet + Collapse + Circular Avatar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#E5E4E0] bg-[#FFFFFF] px-4 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse studio panel"
            title="Collapse Studio Panel"
            className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-1 text-[#57534E] hover:bg-[#EFF4F8] hover:text-[#18181B]"
          >
            <PanelRightClose className="h-3.5 w-3.5" />
          </button>
          <div className="min-w-0">
            <div className="truncate text-xs font-semibold text-[#18181B]">
              {displayName}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-[#2D5A3C]">
                VERIFIED
              </span>
              <span className="font-mono text-[10px] text-[#57534E]">
                {barEnrollmentNumber}
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenProfileModal}
          aria-label="Open Verified Profile Editor"
          title={`${displayName} · Edit Verified Profile`}
          className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#E5E4E0] bg-[#EFF4F8] text-xs font-semibold text-[#2B5B84] transition-colors hover:border-[#2B5B84]"
        >
          {avatarUrl && !avatarLoadError ? (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={avatarUrl}
              alt={displayName}
              onError={onAvatarLoadError}
              className="h-full w-full object-cover"
            />
          ) : (
            <span>{getLawyerInitials(lawyerName)}</span>
          )}
        </button>
      </div>

      {/* Scrollable Body: Studio Grid + Outputs */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* 2-Column Rounded Pill Studio Feature Grid */}
        <section className="space-y-2.5">
          <MicroLabel>STUDIO TOOLS</MicroLabel>
          <div className="grid grid-cols-2 gap-2">
            {WORKSPACE_TOOLS.map((item) => {
              const active = activeTool === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectTool(item.key)}
                  className={`flex flex-col items-start gap-1.5 rounded-2xl border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                      : "border-[#E5E4E0] bg-[#FFFFFF] text-[#18181B] hover:border-[#2B5B84]/50 hover:bg-[#EFF4F8]/40"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <ToolIcon tool={item.key} />
                    <span className="text-xs font-semibold leading-tight">
                      {item.label}
                    </span>
                  </div>
                  <span className="text-[10px] leading-snug text-[#57534E]">
                    {item.shortDesc}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Bottom Section: Case Outputs & Next Actions */}
        <section className="space-y-2.5">
          <MicroLabel>CASE OUTPUTS &amp; NEXT ACTIONS</MicroLabel>

          <div className="space-y-2">
            {nextHearing && (
              <div className="relative rounded-[6px] border border-[#E8DEC8] bg-[#F8F4EC] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#7C5824]">
                      NEXT HEARING REMINDER
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#18181B]">
                      {formatTabularDate(nextHearing.date)} · {nextHearing.time}
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[#57534E]">
                      {nextHearing.courtRoom} — {nextHearing.stage}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuKey(openMenuKey === "hearing" ? null : "hearing")
                    }
                    aria-label="Next hearing actions"
                    className="rounded-[4px] p-1 text-[#7C5824] hover:bg-[#FFFFFF]"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>

                {openMenuKey === "hearing" && (
                  <div className="absolute right-3 top-9 z-20 w-40 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuKey(null);
                        onSelectTool("hearings");
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[#18181B] hover:bg-[#EFF4F8]"
                    >
                      Open Hearings View
                    </button>
                  </div>
                )}
              </div>
            )}

            {nextAppointment && (
              <div className="relative rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#2B5B84]">
                        APPOINTMENT
                      </span>
                      <span
                        className={`rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] uppercase ${
                          nextAppointment.status === "Confirmed"
                            ? "border-[#D7E3DB] bg-[#F0F5F1] text-[#2D5A3C]"
                            : "border-[#E8DEC8] bg-[#F8F4EC] text-[#7C5824]"
                        }`}
                      >
                        {nextAppointment.status}
                      </span>
                    </div>
                    <div className="mt-1 truncate text-xs font-semibold text-[#18181B]">
                      {nextAppointment.title}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#57534E]">
                      {formatTabularDate(nextAppointment.date)} · {nextAppointment.timeSlot}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuKey(
                        openMenuKey === `appt-${nextAppointment.id}`
                          ? null
                          : `appt-${nextAppointment.id}`
                      )
                    }
                    aria-label="Appointment actions"
                    className="rounded-[4px] p-1 text-[#57534E] hover:bg-[#F9F8F6]"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>

                {openMenuKey === `appt-${nextAppointment.id}` && (
                  <div className="absolute right-3 top-9 z-20 w-44 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuKey(null);
                        onSelectTool("appointments");
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[#18181B] hover:bg-[#EFF4F8]"
                    >
                      Open Scheduler
                    </button>
                    {nextAppointment.status === "Proposed" && (
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuKey(null);
                          onConfirmAppointment(nextAppointment.id);
                        }}
                        className="block w-full px-3 py-1.5 text-left text-xs text-[#2D5A3C] hover:bg-[#F0F5F1]"
                      >
                        Confirm Slot
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}

            {savedOutputs.map((out) => (
              <div
                key={out.id}
                className="relative rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
                      SAVED BRIEF · {formatTabularDate(out.createdAt)}
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#18181B]">
                      {out.title}
                    </div>
                    <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-[#57534E]">
                      {out.content}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setOpenMenuKey(
                        openMenuKey === `out-${out.id}` ? null : `out-${out.id}`
                      )
                    }
                    aria-label={`Actions for ${out.title}`}
                    className="rounded-[4px] p-1 text-[#57534E] hover:bg-[#F9F8F6]"
                  >
                    <MoreVertical className="h-3.5 w-3.5" />
                  </button>
                </div>

                {openMenuKey === `out-${out.id}` && (
                  <div className="absolute right-3 top-9 z-20 w-40 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuKey(null);
                        onCopyOutput(out.content);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[#18181B] hover:bg-[#EFF4F8]"
                    >
                      Copy Brief
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuKey(null);
                        onSelectTool("ai_talk");
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[#18181B] hover:bg-[#EFF4F8]"
                    >
                      Open in AI Talk
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOpenMenuKey(null);
                        onDeleteOutput(out.id);
                      }}
                      className="block w-full px-3 py-1.5 text-left text-xs text-[#8C3B32] hover:bg-[#F9F1F0]"
                    >
                      Remove Output
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
