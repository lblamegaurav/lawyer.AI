"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  Clock,
  FileCheck2,
  Layers,
  MessageSquareText,
  RefreshCw,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseAiMessage, CaseDocumentRecord } from "@/lib/cases/types";
import { WorkspacePillInputBar } from "@/components/lawyer/workspace/WorkspacePillInputBar";
import { formatTimeShort } from "@/lib/ui/format";

type AiSubTab = "chat" | "overview" | "analysis" | "talk_summary";

const QUICK_PROMPTS = [
  "Summarize key facts",
  "Find contradictions in documents",
  "Summarize all user & AI talk",
] as const;

export function AiTalkStage({
  caseItem,
  documents,
  messages,
  focusedDocName,
  onClearFocusedDoc,
  aiOverview,
  aiAnalysis,
  aiTalkSummary,
  overviewLoading,
  analysisLoading,
  talkSummaryLoading,
  onGenerateOverview,
  onGenerateAnalysis,
  onGenerateTalkSummary,
  onSendPrompt,
  onOpenDocumentByTitle,
  onSaveToOutputs,
  onOpenAttachment,
}: {
  caseItem: CaseShowcaseRecord;
  documents: CaseDocumentRecord[];
  messages: CaseAiMessage[];
  focusedDocName: string | null;
  onClearFocusedDoc: () => void;
  aiOverview: string | null | undefined;
  aiAnalysis: string | null | undefined;
  aiTalkSummary: string | null | undefined;
  overviewLoading: boolean;
  analysisLoading: boolean;
  talkSummaryLoading: boolean;
  onGenerateOverview: (regenerate: boolean) => Promise<void>;
  onGenerateAnalysis: (regenerate: boolean) => Promise<void>;
  onGenerateTalkSummary: (regenerate: boolean) => Promise<void>;
  onSendPrompt: (prompt: string) => Promise<void>;
  onOpenDocumentByTitle: (title: string) => void;
  onSaveToOutputs: (title: string, content: string) => Promise<void>;
  onOpenAttachment: () => void;
}) {
  const [subTab, setSubTab] = useState<AiSubTab>("chat");
  const [busyPrompt, setBusyPrompt] = useState(false);

  async function triggerPrompt(promptText: string) {
    setBusyPrompt(true);
    setSubTab("chat");
    try {
      await onSendPrompt(promptText);
    } finally {
      setBusyPrompt(false);
    }
  }

  return (
    <div className="flex h-full flex-col bg-[#faf8f5]">
      {/* Crisp Pill Navigation Row (Matching Screenshot Aesthetic) */}
      <div className="px-5 pt-4 pb-2 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { key: "chat", label: "AI Chat", icon: Sparkles },
              { key: "overview", label: "Case Overview", icon: Layers },
              { key: "analysis", label: "Analysis", icon: Clock },
              { key: "talk_summary", label: "Talk Summary", icon: MessageSquareText },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSubTab(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#2c1e16] text-[#faf8f5] shadow-xs"
                    : "border border-[#dfd7ca] bg-[#ffffff] text-[#2c1e16] hover:bg-[#f2ede4]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {focusedDocName && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16]">
            Focused: {focusedDocName}
            <button
              type="button"
              onClick={onClearFocusedDoc}
              aria-label="Clear focused document"
              className="hover:text-[#991b1b]"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        )}
      </div>

      {subTab === "chat" && (
        <>
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
            {/* Highlight Fact Chips Card if first render or always scannable */}
            {caseItem.key_facts.length > 0 && (
              <div className="rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#6e5d53]">
                    GEMINI AI · CASE SNAPSHOT
                  </span>
                  <span className="font-mono text-[10px] text-[#6e5d53]">
                    {documents.filter((d) => d.selected_for_ai).length} Sources Active
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {caseItem.key_facts.slice(0, 4).map((fact, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#f2ede4] px-3 py-1.5 text-xs font-medium text-[#2c1e16]"
                    >
                      <Shield className="h-3 w-3 shrink-0" />
                      <span>{fact}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Chat Feed */}
            <section className="space-y-3.5">
              {messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={`rounded-2xl border p-4 ${
                      isUser
                        ? "ml-auto max-w-[82%] border-[#2c1e16] bg-[#2c1e16] text-[#faf8f5]"
                        : "border-[#dfd7ca] bg-[#ffffff] text-[#14110f]"
                    }`}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-3">
                      <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.08em] opacity-75">
                        {isUser ? "Counsel" : "GEMINI AI"}
                      </span>
                      <span className="font-mono text-[10px] opacity-70">
                        {formatTimeShort(msg.createdAt)}
                      </span>
                    </div>

                    <div className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                      {msg.content}
                    </div>

                    {!isUser && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#dfd7ca] pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {msg.citations.map((cite) => {
                            const exists = documents.some((d) => d.title === cite);
                            return (
                              <button
                                key={cite}
                                type="button"
                                disabled={!exists}
                                onClick={() => exists && onOpenDocumentByTitle(cite)}
                                className="inline-flex items-center gap-1 rounded-md border border-[#dfd7ca] bg-[#faf8f5] px-2 py-0.5 font-mono text-[10px] text-[#2c1e16] hover:bg-[#f2ede4] disabled:opacity-70"
                              >
                                <FileCheck2 className="h-3 w-3" />
                                {cite}
                              </button>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            void onSaveToOutputs(
                              `AI Brief · ${caseItem.case_ref}`,
                              msg.content
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
                        >
                          <BookmarkPlus className="h-3 w-3" />
                          Save Brief
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {busyPrompt && (
                <div className="rounded-2xl border border-[#dfd7ca] bg-[#ffffff] px-4 py-3 text-xs font-medium text-[#2c1e16]">
                  Gemini is analyzing selected sources &amp; conversation history...
                </div>
              )}
            </section>
          </div>

          <div className="border-t border-[#dfd7ca] bg-[#faf8f5] px-5 pt-2.5 pb-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {QUICK_PROMPTS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  disabled={busyPrompt}
                  onClick={() => void triggerPrompt(chip)}
                  className="rounded-full border border-[#dfd7ca] bg-[#ffffff] px-3 py-1 text-[11px] font-medium text-[#2c1e16] transition-colors hover:border-[#2c1e16] hover:bg-[#f2ede4] disabled:opacity-50"
                >
                  {chip}
                </button>
              ))}
            </div>

            <WorkspacePillInputBar
              placeholder="Ask AI"
              disabled={busyPrompt}
              onSubmit={triggerPrompt}
              onOpenAttachment={onOpenAttachment}
            />
          </div>
        </>
      )}

      {subTab === "overview" && (
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-4">
            <div>
              <h2 className="text-sm font-semibold text-[#14110f]">
                Structured Case Overview (14 Sections)
              </h2>
              <p className="text-xs text-[#6e5d53]">
                Complete dossier synthesized from uploaded files, intake answers, and messages.
              </p>
            </div>
            <button
              type="button"
              disabled={overviewLoading}
              onClick={() => void onGenerateOverview(Boolean(aiOverview))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2c1e16] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${overviewLoading ? "animate-spin" : ""}`}
              />
              {overviewLoading
                ? "Generating..."
                : aiOverview
                ? "Regenerate Overview"
                : "Generate Overview"}
            </button>
          </div>

          {aiOverview ? (
            <div className="rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-5 space-y-3">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-[#14110f]">
                {aiOverview}
              </pre>
              <div className="flex justify-end border-t border-[#dfd7ca] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    void onSaveToOutputs(
                      `Case Overview · ${caseItem.case_ref}`,
                      aiOverview
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save to Outputs
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-10 text-center text-xs text-[#6e5d53]">
              Click &ldquo;Generate Overview&rdquo; above to create the structured 14-section case brief.
            </div>
          )}
        </div>
      )}

      {subTab === "analysis" && (
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-4">
            <div>
              <h2 className="text-sm font-semibold text-[#14110f]">
                Initial AI Case Analysis
              </h2>
              <p className="text-xs text-[#6e5d53]">
                Key dispute points, evidentiary gaps, and suggested counsel next steps.
              </p>
            </div>
            <button
              type="button"
              disabled={analysisLoading}
              onClick={() => void onGenerateAnalysis(Boolean(aiAnalysis))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2c1e16] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {analysisLoading
                ? "Analyzing..."
                : aiAnalysis
                ? "Regenerate Analysis"
                : "Generate Analysis"}
            </button>
          </div>

          {aiAnalysis ? (
            <div className="rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-5 space-y-3">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-[#14110f]">
                {aiAnalysis}
              </pre>
              <div className="flex justify-end border-t border-[#dfd7ca] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    void onSaveToOutputs(
                      `Case Analysis · ${caseItem.case_ref}`,
                      aiAnalysis
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save to Outputs
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-10 text-center text-xs text-[#6e5d53]">
              Click &ldquo;Generate Analysis&rdquo; above to evaluate evidentiary strengths and gaps.
            </div>
          )}
        </div>
      )}

      {subTab === "talk_summary" && (
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-4">
            <div>
              <h2 className="text-sm font-semibold text-[#14110f]">
                Unified Client &amp; AI Conversation Summary
              </h2>
              <p className="text-xs text-[#6e5d53]">
                Summarizes all Direct Client Chat, Client–AI Bot queries, Counsel AI Chat, and shared files.
              </p>
            </div>
            <button
              type="button"
              disabled={talkSummaryLoading}
              onClick={() => void onGenerateTalkSummary(Boolean(aiTalkSummary))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2c1e16] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${talkSummaryLoading ? "animate-spin" : ""}`}
              />
              {talkSummaryLoading
                ? "Summarizing..."
                : aiTalkSummary
                ? "Refresh Talk Summary"
                : "Summarize All Talk"}
            </button>
          </div>

          {aiTalkSummary ? (
            <div className="rounded-2xl border border-[#dfd7ca] bg-[#ffffff] p-5 space-y-3">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-[#14110f]">
                {aiTalkSummary}
              </pre>
              <div className="flex justify-end border-t border-[#dfd7ca] pt-3">
                <button
                  type="button"
                  onClick={() =>
                    void onSaveToOutputs(
                      `Talk Summary · ${caseItem.case_ref}`,
                      aiTalkSummary
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-1.5 text-xs font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  Save to Outputs
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-10 text-center text-xs text-[#6e5d53]">
              Click &ldquo;Summarize All Talk&rdquo; above to distill every conversation with the client and AI bots into one executive note.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
