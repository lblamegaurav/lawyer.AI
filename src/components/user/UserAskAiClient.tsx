"use client";

import { useRef, useState, type FormEvent } from "react";
import type { AuthenticatedClientUser } from "@/lib/auth/user-session";
import type {
  ClientAiConversationRecord,
  ClientAiMessage,
} from "@/lib/cases/types";
import type { ClientCaseRecord } from "@/lib/user/portal";
import { PortalHeader } from "@/components/ui/PortalHeader";

const SUGGESTED_QUESTIONS = [
  "Explain my legal situation.",
  "What documents should I prepare?",
  "Summarize my uploaded document simply.",
  "What should I ask my lawyer?",
  "What are the possible next steps?",
  "Explain the legal terms in my case.",
];

export function UserAskAiClient({
  user,
  cases,
  initialConversations,
}: {
  user: AuthenticatedClientUser;
  cases: ClientCaseRecord[];
  initialConversations: ClientAiConversationRecord[];
}) {
  const [conversations, setConversations] =
    useState<ClientAiConversationRecord[]>(initialConversations);
  const [activeConvId, setActiveConvId] = useState<string | null>(
    initialConversations[0]?.id ?? null
  );
  const [messages, setMessages] = useState<ClientAiMessage[]>(
    initialConversations[0]?.messages ?? []
  );

  const [selectedCaseId, setSelectedCaseId] = useState<string>(
    initialConversations[0]?.case_id ?? cases[0]?.id ?? ""
  );
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tempSeqRef = useRef(0);

  const selectedCase = cases.find((c) => c.id === selectedCaseId) ?? null;

  async function selectConversation(conv: ClientAiConversationRecord) {
    setActiveConvId(conv.id);
    setSelectedCaseId(conv.case_id ?? "");
    setSelectedDocId("");
    setError(null);
    setMessages(conv.messages ?? []);

    const res = await fetch(
      `/api/user/ask-ai?conversationId=${encodeURIComponent(conv.id)}`
    );
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.messages)) {
        setMessages(data.messages);
      }
    }
  }

  function startNewConversation() {
    setActiveConvId(null);
    setMessages([]);
    setError(null);
  }

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setError(null);
    setLoading(true);
    setInput("");

    tempSeqRef.current += 1;
    const tempUser: ClientAiMessage = {
      id: `u-temp-${tempSeqRef.current}`,
      role: "user",
      content: trimmed,
      createdAt: "",
    };
    setMessages((prev) => [...prev, tempUser]);

    try {
      const res = await fetch("/api/user/ask-ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: activeConvId ?? undefined,
          message: trimmed,
          caseId: selectedCaseId || undefined,
          documentId: selectedDocId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to reach assistant.");
        return;
      }

      if (data.conversation) {
        const updated = data.conversation as ClientAiConversationRecord;
        setActiveConvId(updated.id);
        setMessages(updated.messages);
        setConversations((prev) => {
          const exists = prev.some((c) => c.id === updated.id);
          return exists
            ? prev.map((c) => (c.id === updated.id ? updated : c))
            : [updated, ...prev];
        });
      }
    } catch {
      setError("Network error communicating with Ask AI.");
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    void sendMessage(input);
  }

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-offwhite lg:overflow-hidden">
      <PortalHeader
        portalLabel="Client Portal"
        authenticatedUser={user.fullName || user.email}
        barEnrollmentNumber={user.fullName ? user.email : null}
        avatarUrl={user.avatarUrl}
        backHref="/user"
        backLabel="← Back to Cases"
      />

      <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
        {/* Left Context & Conversations Sidebar */}
        <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-border-warm bg-surface-white flex flex-col shrink-0">
          <div className="p-4 border-b border-border-warm">
            <button
              type="button"
              onClick={startNewConversation}
              className="w-full py-2.5 px-4 rounded-lg bg-ink-brown text-offwhite text-xs font-medium hover:bg-accent-brown-hover transition-colors"
            >
              + New Conversation
            </button>
          </div>

          <div className="p-4 border-b border-border-warm space-y-3">
            <div>
              <label
                htmlFor="ask-ai-case"
                className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1"
              >
                Case Context
              </label>
              <select
                id="ask-ai-case"
                value={selectedCaseId}
                onChange={(e) => {
                  setSelectedCaseId(e.target.value);
                  setSelectedDocId("");
                }}
                className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
              >
                <option value="">General question</option>
                {cases.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.caseRef} · {c.title}
                  </option>
                ))}
              </select>
            </div>

            {selectedCase && selectedCase.documents.length > 0 && (
              <div>
                <label
                  htmlFor="ask-ai-doc"
                  className="block text-[11px] font-semibold uppercase tracking-wider text-ink-muted mb-1"
                >
                  Uploaded Document
                </label>
                <select
                  id="ask-ai-doc"
                  value={selectedDocId}
                  onChange={(e) => setSelectedDocId(e.target.value)}
                  className="w-full rounded-lg border border-border-warm bg-offwhite px-3 py-2 text-xs text-ink-black"
                >
                  <option value="">All case details</option>
                  {selectedCase.documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.title}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
            <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
              Recent Chats
            </div>
            {conversations.length === 0 ? (
              <p className="px-2 py-4 text-xs text-ink-muted">
                No conversations yet.
              </p>
            ) : (
              conversations.map((conv) => (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => void selectConversation(conv)}
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs truncate transition-colors ${
                    activeConvId === conv.id
                      ? "bg-beige text-ink-brown font-medium border border-border-warm"
                      : "text-ink-black hover:bg-offwhite"
                  }`}
                >
                  {conv.title}
                </button>
              ))
            )}
          </div>
        </aside>

        {/* Main Chat Area */}
        <main className="flex-1 flex flex-col bg-offwhite overflow-hidden">
          <div className="px-6 py-4 border-b border-border-warm bg-surface-white flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div>
              <h1 className="text-lg font-semibold text-ink-black">Ask AI</h1>
              <p className="text-xs text-ink-muted mt-0.5">
                Plain-language answers powered by Gemini on your uploaded documents.
              </p>
            </div>
            {selectedCase && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-full border border-border-warm bg-beige px-2.5 py-1 text-[11px] font-medium text-ink-brown">
                  {selectedCase.caseRef}
                </span>
                {selectedDocId && (
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-800">
                    {
                      selectedCase.documents.find((d) => d.id === selectedDocId)
                        ?.title
                    }
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <div className="max-w-3xl mx-auto space-y-5">
              {messages.length === 0 && (
                <>
                  <div className="rounded-xl border border-border-warm bg-beige/50 p-4 text-xs text-ink-brown leading-relaxed">
                    <strong>Informational Guide:</strong> Answers clarify your uploaded documents and prepare questions for your advocate.
                  </div>

                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted mb-3">
                      Suggested Questions
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {SUGGESTED_QUESTIONS.map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => void sendMessage(q)}
                          className="text-left rounded-xl border border-border-warm bg-surface-white p-4 text-xs font-medium text-ink-black hover:border-ink-brown hover:bg-beige/40 transition-colors"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-4 text-sm whitespace-pre-wrap leading-relaxed ${
                    m.role === "user"
                      ? "bg-ink-brown text-offwhite ml-12"
                      : "bg-surface-white border border-border-warm text-ink-black mr-8"
                  }`}
                >
                  {m.content}
                </div>
              ))}

              {loading && (
                <div className="rounded-xl bg-beige/60 border border-border-warm p-4 text-xs text-ink-brown">
                  Thinking...
                </div>
              )}

              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
                  {error}
                </div>
              )}
            </div>
          </div>

          <div className="p-4 sm:p-5 border-t border-border-warm bg-surface-white shrink-0">
            <form
              onSubmit={handleFormSubmit}
              className="max-w-3xl mx-auto flex items-center gap-3"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about your case or documents..."
                className="flex-1 rounded-lg border border-border-warm bg-offwhite px-4 py-3 text-sm text-ink-black placeholder:text-ink-muted"
              />
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-3 rounded-lg bg-ink-brown text-offwhite text-sm font-medium hover:bg-accent-brown-hover transition-colors shrink-0 disabled:opacity-60"
              >
                Send
              </button>
            </form>
          </div>
        </main>
      </div>
    </div>
  );
}
