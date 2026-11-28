"use client";

import { useState } from "react";
import {
  BookmarkPlus,
  FileCheck2,
  Layers,
  RefreshCw,
  Shield,
  Sparkles,
  X,
} from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseAiMessage, CaseDocumentRecord } from "@/lib/cases/types";
import { WorkspacePillInputBar } from "@/components/lawyer/workspace/WorkspacePillInputBar";
import { formatTimeShort } from "@/lib/ui/format";

type AiSubTab = "chat" | "overview" | "analysis";

const QUICK_PROMPTS = [
  "Summarize key facts",
  "Find contradictions in documents",
  "Draft preliminary reply",
] as const;

export function AiTalkStage({
  caseItem,
  documents,
  messages,
  focusedDocName,
  onClearFocusedDoc,
  aiOverview,
  aiAnalysis,
  overviewLoading,
  analysisLoading,
  onGenerateOverview,
  onGenerateAnalysis,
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
  overviewLoading: boolean;
  analysisLoading: boolean;
  onGenerateOverview: (regenerate: boolean) => Promise<void>;
  onGenerateAnalysis: (regenerate: boolean) => Promise<void>;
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
    <div className="flex h-full flex-col">
      {/* Visual Mode Pill Strip (AI Chat | Case Overview | Initial Analysis) */}
      <div className="border-b border-[#dfd7ca] bg-[#ffffff] px-5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          {(
            [
              { key: "chat", label: "AI Chat", icon: Sparkles },
              { key: "overview", label: "Case Overview (14 Sections)", icon: Layers },
              { key: "analysis", label: "Initial Analysis", icon: Shield },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = subTab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSubTab(item.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#2c1e16] text-[#faf8f5]"
                    : "bg-[#f2ede4] text-[#2c1e16] hover:bg-[#e6dfd3]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {focusedDocName && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#dfd7ca] bg-[#f2ede4] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16]">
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
          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
            {/* Compact Visual Fact Chips & Quick Prompts (Zero Heavy Walls of Text) */}
            <section className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 space-y-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#14110f]">
                  {caseItem.practice_area} · {caseItem.court_level}
                </span>
                <span className="rounded bg-[#f2ede4] px-2 py-0.5 font-mono text-[10px] font-medium text-[#2c1e16]">
                  {documents.filter((d) => d.selected_for_ai).length} Sources Active
                </span>
              </div>

              {caseItem.key_facts.length > 0 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {caseItem.key_facts.slice(0, 3).map((fact, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-2.5 text-xs text-[#14110f]"
                    >
                      <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                      <span className="line-clamp-2">{fact}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                {QUICK_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    disabled={busyPrompt}
                    onClick={() => void triggerPrompt(chip)}
                    className="rounded-full border border-[#dfd7ca] bg-[#faf8f5] px-3.5 py-1.5 text-xs font-medium text-[#2c1e16] transition-colors hover:border-[#2c1e16] hover:bg-[#f2ede4] disabled:opacity-50"
                  >
                    {chip}
                  </button>
                ))}
              </div>
            </section>

            {/* Chat Feed */}
            <section className="space-y-3.5">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`rounded-xl border p-4 ${
                    msg.role === "user"
                      ? "ml-auto max-w-[85%] border-[#2c1e16] bg-[#2c1e16] text-[#faf8f5]"
                      : "border-[#dfd7ca] bg-[#ffffff] text-[#14110f]"
                  }`}
                >
                  <div className="mb-1.5 flex items-center justify-between gap-3">
                    <span className="text-[10px] font-semibold uppercase tracking-wider opacity-75">
                      {msg.role === "user" ? "Counsel" : "Gemini AI"}
                    </span>
                    <span className="font-mono text-[10px] opacity-70">
                      {formatTimeShort(msg.createdAt)}
                    </span>
                  </div>

                  <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">
                    {msg.content}
                  </pre>

                  {msg.role === "assistant" && (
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
                        className="inline-flex items-center gap-1 rounded-md border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-1 text-[11px] font-medium text-[#6e5d53] hover:border-[#2c1e16] hover:text-[#2c1e16]"
                      >
                        <BookmarkPlus className="h-3 w-3" />
                        Save Brief
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {busyPrompt && (
                <div className="rounded-xl border border-[#dfd7ca] bg-[#f2ede4] px-4 py-3 text-xs font-medium text-[#2c1e16]">
                  Gemini is analyzing selected sources...
                </div>
              )}
            </section>
          </div>

          <div className="border-t border-[#dfd7ca] bg-[#ffffff] px-5 py-3">
            <WorkspacePillInputBar
              placeholder="Ask AI about selected case documents..."
              disabled={busyPrompt}
              onSubmit={triggerPrompt}
              onOpenAttachment={onOpenAttachment}
            />
          </div>
        </>
      )}

      {subTab === "overview" && (
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 shadow-sm">
            <div>
              <h2 className="text-sm font-semibold text-[#14110f]">
                Structured Case Overview
              </h2>
              <p className="text-xs text-[#6e5d53]">
                14-section dossier generated from files, intake answers, and chat.
              </p>
            </div>
            <button
              type="button"
              disabled={overviewLoading}
              onClick={() => void onGenerateOverview(Boolean(aiOverview))}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2c1e16] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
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
            <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-5 shadow-sm">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-[#14110f]">
                {aiOverview}
              </pre>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-10 text-center text-xs text-[#6e5d53]">
              Click &ldquo;Generate Overview&rdquo; above to create the structured 14-section case brief.
            </div>
          )}
        </div>
      )}

      {subTab === "analysis" && (
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-4 shadow-sm">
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#2c1e16] px-3.5 py-2 text-xs font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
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
            <div className="rounded-xl border border-[#dfd7ca] bg-[#ffffff] p-5 shadow-sm">
              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm leading-relaxed text-[#14110f]">
                {aiAnalysis}
              </pre>
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-10 text-center text-xs text-[#6e5d53]">
              Click &ldquo;Generate Analysis&rdquo; above to evaluate evidentiary strengths and gaps.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
