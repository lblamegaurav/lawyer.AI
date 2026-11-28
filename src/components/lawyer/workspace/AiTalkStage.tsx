"use client";

import { useState } from "react";
import { BookmarkPlus, FileCheck2, Shield, Sparkles } from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseAiMessage, CaseDocumentRecord } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { WorkspacePillInputBar } from "@/components/lawyer/workspace/WorkspacePillInputBar";
import { formatTimeShort } from "@/lib/ui/format";

const QUICK_PROMPTS = [
  "Summarize key facts",
  "Find contradictions in documents",
  "Draft preliminary reply",
] as const;

export function AiTalkStage({
  caseItem,
  documents,
  messages,
  onSendPrompt,
  onOpenDocumentByTitle,
  onSaveToOutputs,
  onOpenAttachment,
}: {
  caseItem: CaseShowcaseRecord;
  documents: CaseDocumentRecord[];
  messages: CaseAiMessage[];
  onSendPrompt: (prompt: string) => Promise<void>;
  onOpenDocumentByTitle: (title: string) => void;
  onSaveToOutputs: (title: string, content: string) => Promise<void>;
  onOpenAttachment: () => void;
}) {
  const [busyPrompt, setBusyPrompt] = useState(false);

  async function triggerPrompt(promptText: string) {
    setBusyPrompt(true);
    try {
      await onSendPrompt(promptText);
    } finally {
      setBusyPrompt(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
        {/* Auto-Generated Case Brief Summary Card */}
        <section className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[#2B5B84]" />
              <MicroLabel className="text-[#2B5B84]">
                AUTO-GENERATED CASE BRIEF
              </MicroLabel>
            </div>
            <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
              {caseItem.practice_area} · {caseItem.court_level}
            </span>
          </div>

          <p className="text-sm leading-relaxed text-[#18181B]">
            {caseItem.summary}
          </p>

          {caseItem.key_facts.length > 0 && (
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              {caseItem.key_facts.map((fact, idx) => (
                <div
                  key={idx}
                  className="flex items-start gap-2 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-2.5 text-xs leading-snug text-[#18181B]"
                >
                  <Shield className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#2B5B84]" />
                  <span>{fact}</span>
                </div>
              ))}
            </div>
          )}

          {/* 3 Clickable Quick-Prompt Chips */}
          <div className="border-t border-[#E5E4E0] pt-3 flex flex-wrap gap-2">
            {QUICK_PROMPTS.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={busyPrompt}
                onClick={() => void triggerPrompt(chip)}
                className="rounded-full border border-[#E5E4E0] bg-[#F9F8F6] px-3.5 py-1.5 text-xs font-medium text-[#18181B] transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8] hover:text-[#2B5B84] disabled:opacity-50"
              >
                {chip}
              </button>
            ))}
          </div>
        </section>

        {/* Source-Cited Conversation Thread */}
        <section className="space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-[6px] border p-4 ${
                msg.role === "user"
                  ? "ml-auto max-w-[85%] border-[#2B5B84]/35 bg-[#EFF4F8]"
                  : "border-[#E5E4E0] bg-[#FFFFFF]"
              }`}
            >
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-[#57534E]">
                  {msg.role === "user" ? "COUNSEL PROMPT" : "LEXVERIFY AI ANALYST"}
                </span>
                <span className="font-mono text-[10px] text-[#57534E]">
                  {formatTimeShort(msg.createdAt)}
                </span>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#18181B]">
                {msg.content}
              </pre>

              {msg.role === "assistant" && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E4E0] pt-2.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {msg.citations.map((cite) => {
                      const exists = documents.some((d) => d.title === cite);
                      return (
                        <button
                          key={cite}
                          type="button"
                          disabled={!exists}
                          onClick={() => exists && onOpenDocumentByTitle(cite)}
                          className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-2 py-0.5 font-mono text-[10px] text-[#2B5B84] hover:border-[#2B5B84] hover:bg-[#EFF4F8] disabled:opacity-70"
                        >
                          <FileCheck2 className="h-3 w-3" />
                          [Source: {cite}]
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      void onSaveToOutputs(
                        `AI Analysis · ${caseItem.case_ref}`,
                        msg.content
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2.5 py-1 text-[11px] font-medium text-[#57534E] hover:border-[#2B5B84] hover:text-[#2B5B84]"
                  >
                    <BookmarkPlus className="h-3 w-3" />
                    Save to Outputs
                  </button>
                </div>
              )}
            </div>
          ))}

          {busyPrompt && (
            <div className="rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF] px-4 py-3 font-mono text-xs text-[#2B5B84]">
              SYNTHESIZING SELECTED CASE SOURCES...
            </div>
          )}
        </section>
      </div>

      {/* Fixed Bottom Pill Bar */}
      <div className="border-t border-[#E5E4E0] bg-[#F9F8F6] px-5 py-3">
        <WorkspacePillInputBar
          placeholder="Ask AI about selected case documents..."
          disabled={busyPrompt}
          onSubmit={triggerPrompt}
          onOpenAttachment={onOpenAttachment}
        />
      </div>
    </div>
  );
}
