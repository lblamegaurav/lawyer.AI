"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  PanelLeftOpen,
  PanelRightOpen,
} from "lucide-react";
import type {
  CaseShowcaseRecord,
  LawyerContext,
  LawyerProfileRecord,
} from "@/lib/auth/lawyer-session";
import type {
  CaseAppointmentEntry,
  CaseDocumentRecord,
  CaseHearingEntry,
  CaseRecordEntry,
  CaseResultEntry,
  CaseWorkspaceState,
  CaseWorkspaceTool,
  VakalatnamaStatus,
} from "@/lib/cases/types";
import { WORKSPACE_TOOLS } from "@/lib/cases/types";
import type { WorkspaceMutationInput } from "@/lib/validation/workspace";
import { CASE_STATUS_META } from "@/components/lawyer/CaseLedger";
import { ProfileEditorModal } from "@/components/lawyer/ProfileEditorModal";
import { SourcesSidebar } from "@/components/lawyer/workspace/SourcesSidebar";
import { StudioRightSidebar } from "@/components/lawyer/workspace/StudioRightSidebar";
import { AiTalkStage } from "@/components/lawyer/workspace/AiTalkStage";
import { DirectTalkStage } from "@/components/lawyer/workspace/DirectTalkStage";
import { RecordsStage } from "@/components/lawyer/workspace/RecordsStage";
import { ResultsStage } from "@/components/lawyer/workspace/ResultsStage";
import { HearingsStage } from "@/components/lawyer/workspace/HearingsStage";
import { AppointmentsStage } from "@/components/lawyer/workspace/AppointmentsStage";
import { DocumentReaderModal } from "@/components/lawyer/workspace/DocumentReaderModal";
import { AttachmentModal } from "@/components/lawyer/workspace/AttachmentModal";

export function CaseWorkspaceClient({
  initialContext,
  initialCase,
  initialDocuments,
  initialWorkspace,
}: {
  initialContext: LawyerContext;
  initialCase: CaseShowcaseRecord;
  initialDocuments: CaseDocumentRecord[];
  initialWorkspace: CaseWorkspaceState;
}) {
  const [context, setContext] = useState<LawyerContext>(initialContext);
  const [documents, setDocuments] = useState<CaseDocumentRecord[]>(initialDocuments);
  const [workspace, setWorkspace] = useState<CaseWorkspaceState>(initialWorkspace);

  const [activeTool, setActiveTool] = useState<CaseWorkspaceTool>("ai_talk");
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);

  const [focusedDocName, setFocusedDocName] = useState<string | null>(null);
  const [extractingDocId, setExtractingDocId] = useState<string | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [analysisLoading, setAnalysisLoading] = useState(false);
  const [talkSummaryLoading, setTalkSummaryLoading] = useState(false);

  const [readingDoc, setReadingDoc] = useState<CaseDocumentRecord | null>(null);
  const [attachOpen, setAttachOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(
    initialContext.profile.avatar_storage_path ? "/api/lawyer/avatar" : null
  );
  const [avatarLoadError, setAvatarLoadError] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  // Real-time background sync with Client uploads, messages, and appointment updates
  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/lawyer/cases/${initialCase.id}`);
        if (!res.ok) return;
        const data = (await res.json()) as {
          documents?: CaseDocumentRecord[];
          workspace?: CaseWorkspaceState;
        };
        if (Array.isArray(data.documents)) {
          setDocuments(data.documents);
        }
        if (data.workspace) {
          setWorkspace(data.workspace);
        }
      } catch {
        // Ignore transient polling failures
      }
    }, 8000);
    return () => clearInterval(timer);
  }, [initialCase.id]);

  const selectedDocs = documents.filter((d) => d.selected_for_ai);
  const activeToolLabel =
    WORKSPACE_TOOLS.find((t) => t.key === activeTool)?.label ?? "AI Talk";
  const statusMeta = CASE_STATUS_META[initialCase.status];

  async function handleToggleDocument(docId: string, nextValue: boolean) {
    setDocuments((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, selected_for_ai: nextValue } : d))
    );
    setReadingDoc((curr) =>
      curr?.id === docId ? { ...curr, selected_for_ai: nextValue } : curr
    );

    const res = await fetch(
      `/api/lawyer/cases/${initialCase.id}/documents/${docId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected_for_ai: nextValue }),
      }
    );
    if (!res.ok) {
      showToast("Failed to sync source selection");
    }
  }

  async function handleAnalyzeDocument(doc: CaseDocumentRecord) {
    setExtractingDocId(doc.id);
    try {
      const res = await fetch(
        `/api/lawyer/cases/${initialCase.id}/documents/${doc.id}/extract`,
        { method: "POST" }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Extraction failed.");
        return;
      }
      if (data.document) {
        const updated = data.document as CaseDocumentRecord;
        setDocuments((prev) =>
          prev.map((d) => (d.id === updated.id ? updated : d))
        );
      }
      setFocusedDocName(doc.title);
      setActiveTool("ai_talk");
      showToast(`Indexed "${doc.title}" for AI`);
    } finally {
      setExtractingDocId(null);
    }
  }

  async function handleGenerateOverview(regenerate: boolean) {
    setOverviewLoading(true);
    try {
      const res = await fetch(`/api/lawyer/cases/${initialCase.id}/overview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerate }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to generate overview.");
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        ai_overview: data.overview,
        ai_overview_updated_at: data.updatedAt,
      }));
    } finally {
      setOverviewLoading(false);
    }
  }

  async function handleGenerateAnalysis(regenerate: boolean) {
    setAnalysisLoading(true);
    try {
      const res = await fetch(`/api/lawyer/cases/${initialCase.id}/analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerate }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to generate analysis.");
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        ai_analysis: data.analysis,
        ai_analysis_updated_at: data.updatedAt,
      }));
    } finally {
      setAnalysisLoading(false);
    }
  }

  async function handleGenerateTalkSummary(regenerate: boolean) {
    setTalkSummaryLoading(true);
    try {
      const res = await fetch(
        `/api/lawyer/cases/${initialCase.id}/summarize-talk`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ regenerate }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error ?? "Failed to summarize conversations.");
        return;
      }
      setWorkspace((prev) => ({
        ...prev,
        ai_talk_summary: data.summary,
        ai_talk_summary_updated_at: data.updatedAt,
      }));
      showToast("Conversation & AI summary updated");
    } finally {
      setTalkSummaryLoading(false);
    }
  }

  async function handleAiPrompt(prompt: string) {
    const res = await fetch(`/api/lawyer/cases/${initialCase.id}/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt,
        selectedDocumentIds: selectedDocs.map((d) => d.id),
        focusedDocumentName: focusedDocName ?? undefined,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "AI analysis failed.");
      return;
    }
    if (Array.isArray(data.aiMessages)) {
      setWorkspace((prev) => ({ ...prev, ai_messages: data.aiMessages }));
    }
  }

  async function mutateWorkspace(payload: WorkspaceMutationInput, feedback?: string) {
    const res = await fetch(`/api/lawyer/cases/${initialCase.id}/workspace`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error ?? "Failed to update workspace.");
      return;
    }
    if (data.workspace) {
      setWorkspace(data.workspace as CaseWorkspaceState);
      if (feedback) showToast(feedback);
    }
  }

  function handleOpenDocumentByTitle(title: string) {
    const found = documents.find((d) => d.title === title);
    if (found) setReadingDoc(found);
  }

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col lg:flex-row bg-[#faf8f5]">
      {/* Mobile / Small Screen Panel Switcher */}
      <div className="flex items-center justify-between gap-2 border-b border-[#dfd7ca] bg-[#ffffff] px-4 py-2.5 lg:hidden">
        <button
          type="button"
          onClick={() => setLeftCollapsed((c) => !c)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-xs font-medium text-[#14110f]"
        >
          <PanelLeftOpen className="h-3.5 w-3.5 text-[#2c1e16]" />
          Sources ({documents.length})
        </button>

        <span className="font-mono text-[11px] font-medium text-[#2c1e16]">
          {initialCase.case_ref}
        </span>

        <button
          type="button"
          onClick={() => setRightCollapsed((c) => !c)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-xs font-medium text-[#14110f]"
        >
          Studio
          <PanelRightOpen className="h-3.5 w-3.5 text-[#2c1e16]" />
        </button>
      </div>

      {/* LEFT COLUMN (22% Width on Desktop, Collapsible) */}
      {!leftCollapsed && (
        <aside
          aria-label="Case Sources Sidebar"
          className="w-full lg:w-[22%] lg:min-w-[260px] lg:h-full border-b lg:border-b-0 lg:border-r border-[#dfd7ca] shrink-0 overflow-hidden"
        >
          <SourcesSidebar
            documents={documents}
            selectedCount={selectedDocs.length}
            focusedDocName={focusedDocName}
            extractingDocId={extractingDocId}
            onToggleDocument={(id, next) => void handleToggleDocument(id, next)}
            onOpenDocument={(doc) => setReadingDoc(doc)}
            onAnalyzeDocument={(doc) => void handleAnalyzeDocument(doc)}
            onOpenAttach={() => setAttachOpen(true)}
            onCollapse={() => setLeftCollapsed(true)}
          />
        </aside>
      )}

      {/* CENTER COLUMN */}
      <main className="flex-1 min-w-0 lg:h-full flex flex-col bg-[#faf8f5] overflow-hidden">
        <header className="border-b border-[#dfd7ca] bg-[#ffffff] px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {leftCollapsed && (
              <button
                type="button"
                onClick={() => setLeftCollapsed(false)}
                aria-label="Expand sources panel"
                className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#6e5d53] hover:bg-[#f2ede4] hover:text-[#2c1e16]"
              >
                <PanelLeftOpen className="h-3.5 w-3.5" />
                Sources
              </button>
            )}

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-medium text-[#6e5d53]">
                  {initialCase.case_ref}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusMeta.className}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                  {statusMeta.label}
                </span>
                <span className="text-[11px] text-[#6e5d53]">
                  · {initialCase.client_name}
                </span>
              </div>
              <h1 className="mt-0.5 truncate text-sm font-semibold text-[#14110f]">
                {initialCase.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-lg bg-[#f2ede4] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16] border border-[#dfd7ca]">
              {activeToolLabel}
            </span>

            {rightCollapsed && (
              <button
                type="button"
                onClick={() => setRightCollapsed(false)}
                aria-label="Expand studio panel"
                className="hidden lg:inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#6e5d53] hover:bg-[#f2ede4] hover:text-[#2c1e16]"
              >
                Studio
                <PanelRightOpen className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        <div className="flex-1 min-h-0 overflow-hidden">
          {activeTool === "ai_talk" && (
            <AiTalkStage
              caseItem={initialCase}
              documents={documents}
              messages={workspace.ai_messages}
              focusedDocName={focusedDocName}
              onClearFocusedDoc={() => setFocusedDocName(null)}
              aiOverview={workspace.ai_overview}
              aiAnalysis={workspace.ai_analysis}
              aiTalkSummary={workspace.ai_talk_summary}
              overviewLoading={overviewLoading}
              analysisLoading={analysisLoading}
              talkSummaryLoading={talkSummaryLoading}
              onGenerateOverview={handleGenerateOverview}
              onGenerateAnalysis={handleGenerateAnalysis}
              onGenerateTalkSummary={handleGenerateTalkSummary}
              onSendPrompt={handleAiPrompt}
              onOpenDocumentByTitle={handleOpenDocumentByTitle}
              onSaveToOutputs={async (title, content) =>
                mutateWorkspace(
                  { action: "save_output", title, content },
                  "Saved brief to Case Outputs"
                )
              }
              onOpenAttachment={() => setAttachOpen(true)}
            />
          )}

          {activeTool === "direct_talk" && (
            <DirectTalkStage
              caseItem={initialCase}
              messages={workspace.client_messages}
              onSendMessage={async (body) =>
                mutateWorkspace({ action: "send_client_message", body })
              }
              onDeleteMessage={async (messageId, mode) =>
                mutateWorkspace(
                  { action: "delete_client_message", messageId, mode },
                  mode === "for_everyone" ? "Message deleted" : "Removed from view"
                )
              }
              onOpenAttachment={() => setAttachOpen(true)}
            />
          )}

          {activeTool === "records" && (
            <RecordsStage
              vakalatnamaStatus={workspace.vakalatnama_status}
              scratchpad={workspace.scratchpad}
              records={workspace.records}
              onSaveMeta={async (status: VakalatnamaStatus, notes: string) =>
                mutateWorkspace(
                  {
                    action: "save_records_meta",
                    vakalatnamaStatus: status,
                    scratchpad: notes,
                  },
                  "Records & private notes saved"
                )
              }
              onAddRecord={async (entry: Omit<CaseRecordEntry, "id">) =>
                mutateWorkspace(
                  { action: "add_record", ...entry },
                  "Case record entry added"
                )
              }
            />
          )}

          {activeTool === "results" && (
            <ResultsStage
              caseId={initialCase.id}
              results={workspace.results}
              onAddResult={async (entry: Omit<CaseResultEntry, "id">) =>
                mutateWorkspace(
                  { action: "add_result", ...entry },
                  "Court order added"
                )
              }
            />
          )}

          {activeTool === "hearings" && (
            <HearingsStage
              hearings={workspace.hearings}
              onAddHearing={async (
                entry: Omit<CaseHearingEntry, "id" | "actionDone" | "status">
              ) =>
                mutateWorkspace(
                  { action: "add_hearing", ...entry },
                  "Hearing date scheduled"
                )
              }
              onToggleActionDone={async (hearingId, actionDone) =>
                mutateWorkspace({
                  action: "toggle_hearing_action",
                  hearingId,
                  actionDone,
                })
              }
            />
          )}

          {activeTool === "appointments" && (
            <AppointmentsStage
              caseItem={initialCase}
              appointments={workspace.appointments}
              onAddAppointment={async (
                entry: Omit<CaseAppointmentEntry, "id" | "status">
              ) =>
                mutateWorkspace(
                  { action: "add_appointment", ...entry },
                  "Consultation slot proposed"
                )
              }
              onUpdateStatus={async (appointmentId, status) =>
                mutateWorkspace(
                  { action: "update_appointment_status", appointmentId, status },
                  `Appointment marked ${status}`
                )
              }
            />
          )}
        </div>
      </main>

      {/* RIGHT COLUMN (25% Width on Desktop, Collapsible) */}
      {!rightCollapsed && (
        <aside
          aria-label="Studio Feature Grid Sidebar"
          className="w-full lg:w-[25%] lg:min-w-[290px] lg:h-full border-t lg:border-t-0 lg:border-l border-[#dfd7ca] shrink-0 overflow-hidden"
        >
          <StudioRightSidebar
            lawyerName={context.user.full_name}
            barEnrollmentNumber={context.profile.bar_enrollment_number}
            avatarUrl={avatarUrl}
            avatarLoadError={avatarLoadError}
            onAvatarLoadError={() => setAvatarLoadError(true)}
            onOpenProfileModal={() => setProfileModalOpen(true)}
            activeTool={activeTool}
            onSelectTool={(t) => setActiveTool(t)}
            savedOutputs={workspace.saved_outputs}
            hearings={workspace.hearings}
            appointments={workspace.appointments}
            onDeleteOutput={(outputId) =>
              void mutateWorkspace(
                { action: "delete_output", outputId },
                "Saved output removed"
              )
            }
            onCopyOutput={(text) => {
              void navigator.clipboard?.writeText(text);
              showToast("Copied to clipboard");
            }}
            onConfirmAppointment={(appointmentId) =>
              void mutateWorkspace(
                {
                  action: "update_appointment_status",
                  appointmentId,
                  status: "Confirmed",
                },
                "Appointment confirmed"
              )
            }
            onCollapse={() => setRightCollapsed(true)}
          />
        </aside>
      )}

      <DocumentReaderModal
        doc={readingDoc}
        caseId={initialCase.id}
        onToggleSelected={(id, next) => void handleToggleDocument(id, next)}
        onClose={() => setReadingDoc(null)}
      />

      <AttachmentModal
        open={attachOpen}
        caseId={initialCase.id}
        onAdded={(doc) => {
          setDocuments((prev) => [...prev, doc]);
          showToast(`Added source: ${doc.title}`);
        }}
        onClose={() => setAttachOpen(false)}
      />

      <ProfileEditorModal
        open={profileModalOpen}
        context={context}
        avatarUrl={avatarUrl && !avatarLoadError ? avatarUrl : null}
        onAvatarUpdated={(newUrl) => {
          setAvatarLoadError(false);
          setAvatarUrl(newUrl);
          showToast("Profile photo updated");
        }}
        onProfileSaved={(updatedProfile: LawyerProfileRecord, message: string) => {
          setContext((prev) => ({ ...prev, profile: updatedProfile }));
          setProfileModalOpen(false);
          showToast(message);
        }}
        onClose={() => setProfileModalOpen(false)}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 shadow-sm"
        >
          <CheckCircle2 className="h-4 w-4" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}
