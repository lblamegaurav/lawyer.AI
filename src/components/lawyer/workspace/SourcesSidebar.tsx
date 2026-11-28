"use client";

import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  PanelLeftClose,
  Plus,
  Sparkles,
  StickyNote,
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
      <div className="border-b border-[#dfd7ca] bg-[#ffffff] px-4 py-3.5 space-y-2.5">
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
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[#14110f]">Sources</span>
            <span className="rounded bg-[#f2ede4] px-2 py-0.5 text-[11px] font-medium text-[#2c1e16]">
              {selectedCount}/{documents.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onOpenAttach}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#f2ede4] px-2.5 py-1 text-[11px] font-medium text-[#2c1e16] hover:bg-[#e6dfd3]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {documents.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-4 text-center text-xs text-[#6e5d53]">
            No documents attached yet.
          </div>
        ) : (
          documents.map((doc) => {
            const isFocused = focusedDocName === doc.title;
            const status = doc.extraction_status ?? "completed";
            return (
              <div
                key={doc.id}
                className={`rounded-xl border p-3 transition-colors ${
                  isFocused
                    ? "border-[#2c1e16] bg-[#f2ede4]"
                    : doc.selected_for_ai
                    ? "border-[#2c1e16]/35 bg-[#ffffff]"
                    : "border-[#dfd7ca] bg-[#ffffff]/70"
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={Boolean(doc.selected_for_ai)}
                    onChange={(e) => onToggleDocument(doc.id, e.target.checked)}
                    aria-label={`Include ${doc.title} in AI context`}
                    className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#2c1e16]"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {doc.doc_type === "image" ? (
                        <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                      ) : doc.doc_type === "note" ? (
                        <StickyNote className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                      ) : (
                        <FileText className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                      )}
                      <span className="truncate text-xs font-semibold text-[#14110f]">
                        {doc.title}
                      </span>
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-medium uppercase ${
                          doc.source_tag === "Client Upload"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-[#f2ede4] text-[#2c1e16] border border-[#dfd7ca]"
                        }`}
                      >
                        {doc.source_tag}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-medium ${
                          status === "completed"
                            ? "bg-emerald-50 text-emerald-700"
                            : status === "failed"
                            ? "bg-red-50 text-red-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {status}
                      </span>
                    </div>

                    <div className="mt-2.5 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenDocument(doc)}
                        className="rounded-md border border-[#dfd7ca] bg-[#faf8f5] px-2 py-1 text-[11px] font-medium text-[#2c1e16] hover:bg-[#f2ede4]"
                      >
                        Open
                      </button>
                      <button
                        type="button"
                        disabled={extractingDocId === doc.id}
                        onClick={() => onAnalyzeDocument(doc)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#2c1e16] px-2 py-1 text-[11px] font-medium text-[#faf8f5] hover:bg-[#261811] disabled:opacity-55"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        {extractingDocId === doc.id ? "Extracting..." : "Analyze"}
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
