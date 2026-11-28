"use client";

import Link from "next/link";
import {
  ArrowLeft,
  PanelLeftClose,
  Plus,
  Sparkles,
} from "lucide-react";
import type { CaseDocumentRecord } from "@/lib/cases/types";

export function SourcesSidebar({
  documents,
  selectedCount,
  focusedDocName,
  extractingDocId,
  onToggleDocument,
  onOpenDocument,
  onAnalyzeDocument,
  onOpenAttach,
  onCollapse,
}: {
  documents: CaseDocumentRecord[];
  selectedCount: number;
  focusedDocName: string | null;
  extractingDocId: string | null;
  onToggleDocument: (docId: string, nextValue: boolean) => void;
  onOpenDocument: (doc: CaseDocumentRecord) => void;
  onAnalyzeDocument: (doc: CaseDocumentRecord) => void;
  onOpenAttach: () => void;
  onCollapse: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-[#faf8f5]">
      <div className="border-b border-[#dfd7ca] bg-[#ffffff] px-4 py-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6e5d53] transition-colors hover:text-[#14110f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cases
          </Link>

          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sources panel"
            className="rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-1 text-[#6e5d53] hover:bg-[#f2ede4] hover:text-[#14110f]"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#14110f]">
            SOURCES ({selectedCount}/{documents.length})
          </span>

          <button
            type="button"
            onClick={onOpenAttach}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-5 text-center text-xs text-[#6e5d53]">
            No client uploads or notes yet.
          </div>
        ) : (
          documents.map((doc) => {
            const isFocused = focusedDocName === doc.title;
            return (
              <div
                key={doc.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  isFocused
                    ? "border-[#2c1e16] bg-[#f2ede4]"
                    : doc.selected_for_ai
                    ? "border-[#dfd7ca] bg-[#ffffff] hover:border-[#2c1e16]/50"
                    : "border-[#dfd7ca]/70 bg-[#ffffff]/65"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(doc.selected_for_ai)}
                    onChange={(e) => onToggleDocument(doc.id, e.target.checked)}
                    aria-label={`Include ${doc.title} in AI context`}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#2c1e16] rounded"
                  />

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-[#14110f]">
                        {doc.title}
                      </span>
                      {doc.source_tag === "Client Upload" && (
                        <span className="shrink-0 rounded border border-[#dfd7ca] bg-[#f2ede4] px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase text-[#2c1e16]">
                          Client
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16] transition-colors hover:bg-[#f2ede4]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        disabled={extractingDocId === doc.id}
                        onClick={() => onAnalyzeDocument(doc)}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#2c1e16] px-2.5 py-1 text-[11px] font-medium text-[#faf8f5] transition-colors hover:bg-[#261811] disabled:opacity-55"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {extractingDocId === doc.id ? "Analyzing..." : "Analyze"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
