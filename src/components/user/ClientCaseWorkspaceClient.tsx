"use client";

import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CalendarCheck2,
  CalendarClock,
  Check,
  CheckCheck,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  MessageSquare,
  Paperclip,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react";
import type { AuthenticatedClientUser } from "@/lib/auth/user-session";
import type { ClientAiMessage } from "@/lib/cases/types";
import type {
  ClientCaseDocumentSummary,
  ClientCaseRecord,
} from "@/lib/user/portal";
import { PortalHeader } from "@/components/ui/PortalHeader";
import { formatTabularDate, formatTimeShort } from "@/lib/ui/format";

const CLIENT_AI_CHIPS = [
  "Summarize all my chat messages, uploaded documents, hearings, and orders",
  "Explain the latest court order or hearing update",
  "What documents should I upload or keep ready next?",
  "What questions should I ask my advocate?",
] as const;

export function ClientCaseWorkspaceClient({
  user,
  initialCase,
  backHref = "/user",
}: {
  user: AuthenticatedClientUser;
  initialCase: ClientCaseRecord;
  backHref?: string;
}) {
  const [caseItem, setCaseItem] = useState<ClientCaseRecord>(initialCase);
  const [centerTab, setCenterTab] = useState<"chat" | "ai">("chat");

  // Direct Lawyer Chat state
  const [chatText, setChatText] = useState("");
  const [chatFile, setChatFile] = useState<File | null>(null);
  const [sendingChat, setSendingChat] = useState(false);
  const [msgMenuId, setMsgMenuId] = useState<string | null>(null);

  // Ask Case AI state
  const [aiConvId, setAiConvId] = useState<string | undefined>(undefined);
  const [aiMessages, setAiMessages] = useState<ClientAiMessage[]>([]);
  const [aiInput, setAiInput] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const aiSeqRef = useRef(0);

  // Additional Upload state
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [readingDoc, setReadingDoc] = useState<ClientCaseDocumentSummary | null>(
    null
  );

  // Reschedule modal / note
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const [rescheduleNote, setRescheduleNote] = useState("");
  const [apptBusyId, setApptBusyId] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const extraUploadRef = useRef<HTMLInputElement | null>(null);
  const chatFileRef = useRef<HTMLInputElement | null>(null);

  function showNotice(msg: string) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }

  async function refreshCaseSilently() {
    try {
      const res = await fetch(`/api/user/cases/${caseItem.id}`);
      if (!res.ok) return;
      const data = (await res.json()) as { caseItem?: ClientCaseRecord };
      if (data.caseItem) {
        setCaseItem(data.caseItem);
      }
    } catch {
      // Silent background sync
    }
  }

  useEffect(() => {
    const timer = setInterval(() => {
      void refreshCaseSilently();
    }, 8000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [caseItem.id]);

  async function handleExtraDocumentUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setSyncError(`${file.name} exceeds the 5 MB file limit.`);
      return;
    }

    setSyncError(null);
    setUploadingDoc(true);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch(`/api/user/cases/${caseItem.id}/documents`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Failed to upload document.");
        return;
      }
      await refreshCaseSilently();
      showNotice(`Uploaded "${file.name}" and synced with your advocate`);
    } catch {
      setSyncError("Network error uploading document.");
    } finally {
      setUploadingDoc(false);
    }
  }

  async function handleSendDirectMessage(e: FormEvent) {
    e.preventDefault();
    if (sendingChat) return;
    const trimmed = chatText.trim();
    if (!trimmed && !chatFile) return;

    setSyncError(null);
    setSendingChat(true);
    try {
      let res: Response;
      if (chatFile) {
        const fd = new FormData();
        fd.set("body", trimmed || `Attached file: ${chatFile.name}`);
        fd.set("file", chatFile);
        res = await fetch(`/api/user/cases/${caseItem.id}/messages`, {
          method: "POST",
          body: fd,
        });
      } else {
        res = await fetch(`/api/user/cases/${caseItem.id}/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: trimmed }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Failed to send message.");
        return;
      }
      setChatText("");
      setChatFile(null);
      await refreshCaseSilently();
    } catch {
      setSyncError("Network error sending message.");
    } finally {
      setSendingChat(false);
    }
  }

  async function handleDeleteMessage(
    messageId: string,
    mode: "for_me" | "for_everyone"
  ) {
    setMsgMenuId(null);
    setSyncError(null);
    try {
      const res = await fetch(`/api/user/cases/${caseItem.id}/messages`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, mode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Could not delete message.");
        return;
      }
      if (Array.isArray(data.messages)) {
        setCaseItem((prev) => ({ ...prev, messages: data.messages }));
      }
    } catch {
      setSyncError("Network error deleting message.");
    }
  }

  async function askCaseAi(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed || aiLoading) return;
    setAiError(null);
    setAiLoading(true);
    setAiInput("");

    aiSeqRef.current += 1;
    const tempUser: ClientAiMessage = {
      id: `client-ai-temp-${aiSeqRef.current}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    setAiMessages((prev) => [...prev, tempUser]);

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          caseId: caseItem.id,
          conversationId: aiConvId,
          message: trimmed,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error ?? "Ask Case AI failed.");
        return;
      }
      if (data.conversation) {
        setAiConvId(data.conversation.id);
        setAiMessages(data.conversation.messages ?? []);
      }
    } catch {
      setAiError("Network error contacting Case AI.");
    } finally {
      setAiLoading(false);
    }
  }

  async function handleAppointmentResponse(
    appointmentId: string,
    status: "Confirmed" | "Reschedule Requested",
    note?: string
  ) {
    setApptBusyId(appointmentId);
    setSyncError(null);
    try {
      const res = await fetch(
        `/api/user/cases/${caseItem.id}/appointments/${appointmentId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status, note }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setSyncError(data.error ?? "Unable to update appointment.");
        return;
      }
      if (Array.isArray(data.appointments)) {
        setCaseItem((prev) => ({ ...prev, appointments: data.appointments }));
        showNotice(
          status === "Confirmed"
            ? "Appointment confirmed"
            : "Reschedule request sent to your advocate"
        );
      }
      setRescheduleId(null);
      setRescheduleNote("");
    } finally {
      setApptBusyId(null);
    }
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-offwhite lg:overflow-hidden">
      <PortalHeader
        portalLabel="Client Portal"
        authenticatedUser={user.fullName || user.email}
        barEnrollmentNumber={caseItem.caseRef}
        avatarUrl={user.avatarUrl}
        backHref={backHref}
        backLabel="← Back to Cases"
      />

      {/* 3-Pane Responsive Workspace Grid */}
      <div className="flex-1 min-h-0 flex flex-col lg:grid lg:grid-cols-[260px_1fr_320px] xl:grid-cols-[290px_1fr_350px] overflow-hidden">
        {/* LEFT PANEL: My Uploaded Resources */}
        <aside className="border-b lg:border-b-0 lg:border-r border-border-warm bg-surface-white flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 border-b border-border-warm flex items-center justify-between gap-2">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                SOURCES
              </div>
              <h2 className="text-xs font-semibold text-ink-black mt-0.5">
                My Uploaded Resources ({caseItem.documents.length})
              </h2>
            </div>

            <button
              type="button"
              disabled={uploadingDoc}
              onClick={() => extraUploadRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg bg-ink-brown px-2.5 py-1.5 text-[11px] font-medium text-offwhite hover:bg-accent-brown-hover disabled:opacity-50"
            >
              <Upload className="h-3 w-3" />
              {uploadingDoc ? "Syncing..." : "Upload"}
            </button>
            <input
              ref={extraUploadRef}
              type="file"
              accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
              className="sr-only"
              onChange={(e) => void handleExtraDocumentUpload(e)}
            />
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
            {caseItem.documents.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border-warm bg-offwhite p-5 text-center text-xs text-ink-muted">
                No files attached yet. Upload FIRs, agreements, or receipts to sync with your advocate.
              </div>
            ) : (
              caseItem.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-xl border border-border-warm bg-offwhite p-3 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <FileText className="mt-0.5 h-4 w-4 shrink-0 text-ink-brown" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-semibold text-ink-black">
                        {doc.title}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-ink-muted">
                        {doc.docType.toUpperCase()} ·{" "}
                        {Math.max(1, Math.round(doc.fileSizeBytes / 1024))} KB
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setReadingDoc(doc)}
                      className="rounded-md border border-border-warm bg-surface-white px-2 py-1 text-[11px] font-medium text-ink-brown hover:bg-beige"
                    >
                      View Text
                    </button>
                    <a
                      href={`/api/user/cases/${caseItem.id}/documents/${doc.id}/file`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-muted hover:text-ink-black"
                    >
                      Raw File
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))
            )}
          </div>
        </aside>

        {/* CENTER PANEL: Tabbed Switcher (Direct Lawyer Chat | Ask Case AI) */}
        <main className="flex-1 min-w-0 flex flex-col bg-offwhite overflow-hidden">
          <div className="border-b border-border-warm bg-surface-white px-5 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-semibold uppercase text-ink-muted">
                  {caseItem.caseRef} · {caseItem.category}
                </span>
                {caseItem.assignedLawyer && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-800">
                    <UserCheck className="h-3 w-3" />
                    {caseItem.assignedLawyer.fullName}
                  </span>
                )}
              </div>
              <h1 className="mt-0.5 truncate text-sm font-semibold text-ink-black">
                {caseItem.title}
              </h1>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setCenterTab("chat")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  centerTab === "chat"
                    ? "bg-ink-brown text-offwhite"
                    : "bg-beige text-ink-brown hover:bg-beige-dark"
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                Direct Lawyer Chat
              </button>
              <button
                type="button"
                onClick={() => setCenterTab("ai")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  centerTab === "ai"
                    ? "bg-ink-brown text-offwhite"
                    : "bg-beige text-ink-brown hover:bg-beige-dark"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                Ask Case AI
              </button>
              <button
                type="button"
                onClick={() => void refreshCaseSilently()}
                aria-label="Sync latest updates"
                title="Refresh live updates"
                className="rounded-lg border border-border-warm bg-offwhite p-1.5 text-ink-muted hover:text-ink-black"
              >
                <RefreshCw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {syncError && (
            <div className="mx-5 mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
              {syncError}
            </div>
          )}

          {centerTab === "chat" ? (
            <>
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-3.5">
                {caseItem.messages.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border-warm bg-surface-white p-8 text-center text-xs text-ink-muted">
                    Start a private direct thread with{" "}
                    {caseItem.assignedLawyer?.fullName || "your assigned advocate"}.
                    All messages remain saved across sessions.
                  </div>
                ) : (
                  caseItem.messages.map((msg) => {
                    const isMine = msg.sender === "client";
                    const isDeletedAll = Boolean(msg.deletedForEveryone);
                    const menuOpen = msgMenuId === msg.id;

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${
                          isMine ? "items-end" : "items-start"
                        }`}
                      >
                        <div
                          className={`max-w-[82%] rounded-xl border p-3.5 ${
                            isMine
                              ? "border-ink-brown/30 bg-beige"
                              : "border-border-warm bg-surface-white"
                          }`}
                        >
                          <div className="mb-1 flex items-center justify-between gap-4">
                            <span className="text-[11px] font-semibold text-ink-black">
                              {isMine ? "You" : msg.senderName}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[10px] text-ink-muted">
                                {formatTabularDate(msg.createdAt)} ·{" "}
                                {formatTimeShort(msg.createdAt)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setMsgMenuId(menuOpen ? null : msg.id)
                                }
                                aria-label="Message delete options"
                                className="rounded p-0.5 text-ink-muted hover:text-red-700"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          </div>

                          {menuOpen && (
                            <div className="mb-2 flex flex-wrap gap-1.5 rounded-lg border border-border-warm bg-surface-white p-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleDeleteMessage(msg.id, "for_me")
                                }
                                className="rounded px-2 py-1 text-[11px] font-medium text-ink-muted hover:bg-offwhite hover:text-ink-black"
                              >
                                Delete for me
                              </button>
                              {isMine && !isDeletedAll && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDeleteMessage(
                                      msg.id,
                                      "for_everyone"
                                    )
                                  }
                                  className="rounded px-2 py-1 text-[11px] font-medium text-red-700 hover:bg-red-50"
                                >
                                  Delete for everyone
                                </button>
                              )}
                            </div>
                          )}

                          {isDeletedAll ? (
                            <p className="text-xs italic text-ink-muted">
                              Message deleted
                            </p>
                          ) : (
                            <p className="text-sm leading-relaxed text-ink-black whitespace-pre-wrap">
                              {msg.body}
                            </p>
                          )}

                          {!isDeletedAll && msg.attachmentTitle && (
                            <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-border-warm bg-surface-white px-2.5 py-1 font-mono text-[11px] text-ink-brown">
                              <Paperclip className="h-3 w-3" />
                              {msg.attachmentTitle}
                            </div>
                          )}

                          {isMine && !isDeletedAll && (
                            <div className="mt-1.5 flex items-center justify-end gap-1 font-mono text-[10px] text-ink-brown">
                              {msg.readStatus === "Read" ? (
                                <CheckCheck className="h-3 w-3 text-emerald-700" />
                              ) : (
                                <Check className="h-3 w-3" />
                              )}
                              {msg.readStatus}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="border-t border-border-warm bg-surface-white px-5 py-3">
                {chatFile && (
                  <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-border-warm bg-beige px-2.5 py-1 text-xs text-ink-brown">
                    <Paperclip className="h-3 w-3" />
                    <span>{chatFile.name}</span>
                    <button
                      type="button"
                      onClick={() => setChatFile(null)}
                      aria-label="Remove attachment"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                )}

                <form
                  onSubmit={(e) => void handleSendDirectMessage(e)}
                  className="flex items-center gap-2"
                >
                  <button
                    type="button"
                    onClick={() => chatFileRef.current?.click()}
                    aria-label="Attach file to message"
                    className="rounded-xl border border-border-warm bg-offwhite p-2.5 text-ink-brown hover:bg-beige"
                  >
                    <Paperclip className="h-4 w-4" />
                  </button>
                  <input
                    ref={chatFileRef}
                    type="file"
                    accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      if (f && f.size > 5 * 1024 * 1024) {
                        setSyncError(`${f.name} exceeds 5 MB limit.`);
                        return;
                      }
                      setChatFile(f);
                    }}
                  />
                  <input
                    type="text"
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder={`Message ${
                      caseItem.assignedLawyer?.fullName || "your advocate"
                    }...`}
                    className="flex-1 rounded-xl border border-border-warm bg-offwhite px-4 py-2.5 text-sm text-ink-black placeholder:text-ink-muted"
                  />
                  <button
                    type="submit"
                    disabled={sendingChat || (!chatText.trim() && !chatFile)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-ink-brown px-4 py-2.5 text-xs font-semibold text-offwhite hover:bg-accent-brown-hover disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    Send
                  </button>
                </form>
              </div>
            </>
          ) : (
            <>
              <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
                {aiMessages.length === 0 && (
                  <div className="space-y-4">
                    <div className="rounded-xl border border-border-warm bg-surface-white p-4 text-xs text-ink-muted leading-relaxed">
                      <strong className="text-ink-black">Case AI Guide:</strong>{" "}
                      Powered by Gemini across all{" "}
                      <strong>{caseItem.documents.length} uploaded files</strong>,
                      hearings, and court orders in{" "}
                      <strong>{caseItem.caseRef}</strong>. Private counsel notes
                      remain strictly hidden.
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {CLIENT_AI_CHIPS.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => void askCaseAi(chip)}
                          className="rounded-xl border border-border-warm bg-surface-white p-3.5 text-left text-xs font-medium text-ink-black hover:border-ink-brown hover:bg-beige/40 transition-colors"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {aiMessages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed ${
                      m.role === "user"
                        ? "ml-auto max-w-[85%] border-ink-brown bg-ink-brown text-offwhite"
                        : "border-border-warm bg-surface-white text-ink-black"
                    }`}
                  >
                    {m.content}
                  </div>
                ))}

                {aiLoading && (
                  <div className="rounded-xl border border-border-warm bg-beige px-4 py-3 text-xs text-ink-brown">
                    Gemini is analyzing your complete case record...
                  </div>
                )}

                {aiError && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
                    {aiError}
                  </div>
                )}
              </div>

              <div className="border-t border-border-warm bg-surface-white px-5 py-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void askCaseAi(aiInput);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={aiInput}
                    onChange={(e) => setAiInput(e.target.value)}
                    placeholder="Ask Case AI about your documents, orders, or next step..."
                    className="flex-1 rounded-xl border border-border-warm bg-offwhite px-4 py-2.5 text-sm text-ink-black placeholder:text-ink-muted"
                  />
                  <button
                    type="submit"
                    disabled={aiLoading || !aiInput.trim()}
                    className="rounded-xl bg-ink-brown px-4 py-2.5 text-xs font-semibold text-offwhite hover:bg-accent-brown-hover disabled:opacity-50"
                  >
                    Ask AI
                  </button>
                </form>
              </div>
            </>
          )}
        </main>

        {/* RIGHT PANEL: Live Lawyer Updates (Appointments, Hearings, Court Orders, Public Records) */}
        <aside className="border-t lg:border-t-0 lg:border-l border-border-warm bg-surface-white flex flex-col overflow-hidden">
          <div className="px-4 py-3.5 border-b border-border-warm flex items-center justify-between">
            <div>
              <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                LIVE SYNC
              </div>
              <h2 className="text-xs font-semibold text-ink-black mt-0.5">
                Lawyer Updates &amp; Schedule
              </h2>
            </div>
            <span className="rounded bg-beige px-2 py-0.5 font-mono text-[10px] text-ink-brown">
              {caseItem.vakalatnamaStatus}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-5">
            {/* 1. Scheduled Appointments */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <CalendarCheck2 className="h-3.5 w-3.5 text-ink-brown" />
                Appointments ({caseItem.appointments.length})
              </div>

              {caseItem.appointments.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-warm bg-offwhite p-3.5 text-xs text-ink-muted">
                  No consultation slots scheduled yet.
                </p>
              ) : (
                caseItem.appointments.map((appt) => (
                  <div
                    key={appt.id}
                    className="rounded-xl border border-border-warm bg-offwhite p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink-black">
                        {appt.title}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] uppercase border ${
                          appt.status === "Confirmed"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                            : appt.status === "Reschedule Requested"
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-border-warm bg-beige text-ink-brown"
                        }`}
                      >
                        {appt.status}
                      </span>
                    </div>

                    <div className="text-ink-muted font-mono text-[11px]">
                      {formatTabularDate(appt.date)} · {appt.timeSlot}
                    </div>
                    <div className="text-[11px] text-ink-brown">{appt.mode}</div>
                    {appt.notes && (
                      <p className="text-[11px] text-ink-muted">{appt.notes}</p>
                    )}

                    {(appt.status === "Proposed" ||
                      appt.status === "Reschedule Requested") && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <button
                          type="button"
                          disabled={apptBusyId === appt.id}
                          onClick={() =>
                            void handleAppointmentResponse(appt.id, "Confirmed")
                          }
                          className="rounded-lg bg-ink-brown px-2.5 py-1 text-[11px] font-medium text-offwhite hover:bg-accent-brown-hover disabled:opacity-50"
                        >
                          Confirm
                        </button>
                        {appt.status !== "Reschedule Requested" && (
                          <button
                            type="button"
                            onClick={() => setRescheduleId(appt.id)}
                            className="rounded-lg border border-border-warm bg-surface-white px-2.5 py-1 text-[11px] font-medium text-ink-brown hover:bg-beige"
                          >
                            Request Reschedule
                          </button>
                        )}
                      </div>
                    )}

                    {rescheduleId === appt.id && (
                      <div className="space-y-1.5 pt-1 border-t border-border-warm">
                        <input
                          type="text"
                          value={rescheduleNote}
                          onChange={(e) => setRescheduleNote(e.target.value)}
                          placeholder="Preferred date / time note..."
                          className="w-full rounded-lg border border-border-warm bg-surface-white px-2.5 py-1.5 text-xs text-ink-black"
                        />
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            disabled={apptBusyId === appt.id}
                            onClick={() =>
                              void handleAppointmentResponse(
                                appt.id,
                                "Reschedule Requested",
                                rescheduleNote
                              )
                            }
                            className="rounded-lg bg-ink-brown px-2.5 py-1 text-[11px] text-offwhite"
                          >
                            Send Request
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRescheduleId(null);
                              setRescheduleNote("");
                            }}
                            className="rounded-lg border border-border-warm px-2.5 py-1 text-[11px] text-ink-muted"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </section>

            {/* 2. Hearings */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <CalendarClock className="h-3.5 w-3.5 text-ink-brown" />
                Hearings ({caseItem.hearings.length})
              </div>

              {caseItem.hearings.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-warm bg-offwhite p-3.5 text-xs text-ink-muted">
                  No court hearing dates logged yet.
                </p>
              ) : (
                caseItem.hearings.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-border-warm bg-offwhite p-3.5 space-y-1 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-ink-black">
                        {formatTabularDate(h.date)} · {h.time}
                      </span>
                      <span className="rounded bg-beige px-2 py-0.5 font-mono text-[10px] text-ink-brown">
                        {h.status}
                      </span>
                    </div>
                    <div className="font-medium text-ink-black">{h.stage}</div>
                    <div className="text-[11px] text-ink-muted">
                      {h.courtRoom} · {h.bench}
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* 3. Court Results & Orders */}
            <section className="space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
                <Gavel className="h-3.5 w-3.5 text-ink-brown" />
                Court Results &amp; Orders ({caseItem.results.length})
              </div>

              {caseItem.results.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border-warm bg-offwhite p-3.5 text-xs text-ink-muted">
                  Court orders and interim rulings shared by your advocate will appear here.
                </p>
              ) : (
                caseItem.results.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-xl border border-border-warm bg-offwhite p-3.5 space-y-1.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-800">
                        {order.outcome}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted">
                        {formatTabularDate(order.orderDate)}
                      </span>
                    </div>
                    <div className="font-semibold text-ink-black">
                      {order.orderTitle}
                    </div>
                    <div className="text-[11px] text-ink-muted">
                      {order.courtName}
                    </div>
                    <p className="text-[11px] text-ink-black leading-relaxed">
                      {order.summary}
                    </p>
                    <a
                      href={`/api/user/cases/${caseItem.id}/results/${order.id}/download`}
                      className="inline-flex items-center gap-1 pt-1 text-[11px] font-medium text-ink-brown hover:underline"
                    >
                      <Download className="h-3 w-3" />
                      Download Order Summary
                    </a>
                  </div>
                ))
              )}
            </section>
          </div>
        </aside>
      </div>

      {/* Document Text Reader Modal */}
      {readingDoc && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#14110f]/45 backdrop-blur-sm p-4"
          onClick={() => setReadingDoc(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-2xl max-h-[85vh] flex flex-col rounded-xl border border-border-warm bg-surface-white overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border-warm bg-offwhite px-5 py-3.5">
              <div className="min-w-0">
                <span className="font-mono text-[10px] uppercase text-ink-muted">
                  EXTRACTED DOCUMENT TEXT
                </span>
                <h3 className="truncate text-sm font-semibold text-ink-black">
                  {readingDoc.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReadingDoc(null)}
                aria-label="Close document viewer"
                className="rounded-lg border border-border-warm bg-surface-white p-1.5 text-ink-muted hover:text-ink-black"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-ink-black">
                {readingDoc.contentText}
              </pre>
            </div>
            <div className="flex justify-between border-t border-border-warm bg-offwhite px-5 py-3">
              <Link
                href={backHref}
                className="inline-flex items-center gap-1 text-xs text-ink-muted hover:text-ink-black"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Cases
              </Link>
              <button
                type="button"
                onClick={() => setReadingDoc(null)}
                className="rounded-lg bg-ink-brown px-4 py-1.5 text-xs font-medium text-offwhite"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800 shadow-sm">
          {notice}
        </div>
      )}
    </div>
  );
}
