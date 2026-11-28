"use client";

import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Image as ImageIcon,
  PanelLeftClose,
  Plus,
  StickyNote,
} from "lucide-react";
import type { CaseDocumentRecord } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function SourcesSidebar({
  documents,
  selectedCount,
  onToggleDocument,
  onOpenDocument,
  onOpenAttach,
  onCollapse,
}: {
  documents: CaseDocumentRecord[];
  selectedCount: number;
  onToggleDocument: (docId: string, nextValue: boolean) => void;
  onOpenDocument: (doc: CaseDocumentRecord) => void;
  onOpenAttach: () => void;
  onCollapse: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-[#faf8f5]">
      {/* Left Header: Back Link + Sources Counter + Collapse */}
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
            title="Collapse Sources Panel"
            className="rounded-lg border border-[#dfd7ca] bg-[#faf8f5] p-1 text-[#6e5d53] hover:bg-[#f2ede4] hover:text-[#14110f]"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <MicroLabel>SOURCES / CASE DOCUMENTS</MicroLabel>
            <div className="mt-0.5 font-mono text-[11px] text-[#6e5d53]">
              {selectedCount} of {documents.length} selected for AI
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAttach}
            className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 text-[11px] font-medium text-[#14110f] transition-colors hover:border-[#2c1e16] hover:bg-[#f2ede4] hover:text-[#2c1e16]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
      </div>

      {/* Collapsed Document List (Never Auto-Opened) */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {documents.length === 0 ? (
          <div className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-4 text-center text-xs text-[#6e5d53]">
            No case sources uploaded yet.
          </div>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.id}
              className={`rounded-xl border p-3 transition-colors ${
                doc.selected_for_ai
                  ? "border-[#2c1e16]/45 bg-[#f2ede4]/65"
                  : "border-[#dfd7ca] bg-[#ffffff] hover:bg-[#ffffff]"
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

                <button
                  type="button"
                  onClick={() => onOpenDocument(doc)}
                  className="min-w-0 flex-1 text-left group"
                >
                  <div className="flex items-center gap-1.5">
                    {doc.doc_type === "image" ? (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                    ) : doc.doc_type === "note" ? (
                      <StickyNote className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#2c1e16]" />
                    )}
                    <span className="truncate text-xs font-medium text-[#14110f] group-hover:text-[#2c1e16] group-hover:underline">
                      {doc.title}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-lg border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.06em] ${
                        doc.source_tag === "Client Upload"
                          ? "border-[#a7f3d0] bg-[#ecfdf5] text-[#166534]"
                          : "border-[#dfd7ca] bg-[#ffffff] text-[#6e5d53]"
                      }`}
                    >
                      {doc.source_tag}
                    </span>
                    <span className="font-mono text-[10px] text-[#6e5d53]">
                      Read →
                    </span>
                  </div>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
