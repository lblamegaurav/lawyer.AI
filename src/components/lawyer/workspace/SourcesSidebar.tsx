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
    <div className="flex h-full flex-col bg-[#F9F8F6]">
      {/* Left Header: Back Link + Sources Counter + Collapse */}
      <div className="border-b border-[#E5E4E0] bg-[#FFFFFF] px-4 py-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] transition-colors hover:text-[#18181B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cases
          </Link>

          <button
            type="button"
            onClick={onCollapse}
            aria-label="Collapse sources panel"
            title="Collapse Sources Panel"
            className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-1 text-[#57534E] hover:bg-[#EFF4F8] hover:text-[#18181B]"
          >
            <PanelLeftClose className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <div>
            <MicroLabel>SOURCES / CASE DOCUMENTS</MicroLabel>
            <div className="mt-0.5 font-mono text-[11px] text-[#57534E]">
              {selectedCount} of {documents.length} selected for AI
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenAttach}
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-2.5 py-1 text-[11px] font-medium text-[#18181B] transition-colors hover:border-[#2B5B84] hover:bg-[#EFF4F8] hover:text-[#2B5B84]"
          >
            <Plus className="h-3 w-3" />
            Add
          </button>
        </div>
      </div>

      {/* Collapsed Document List (Never Auto-Opened) */}
      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {documents.length === 0 ? (
          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-4 text-center text-xs text-[#57534E]">
            No case sources uploaded yet.
          </div>
        ) : (
          documents.map((doc) => (
            <div
              key={doc.id}
              className={`rounded-[6px] border p-3 transition-colors ${
                doc.selected_for_ai
                  ? "border-[#2B5B84]/45 bg-[#EFF4F8]/65"
                  : "border-[#E5E4E0] bg-[#FFFFFF] hover:bg-[#FFFFFF]"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={Boolean(doc.selected_for_ai)}
                  onChange={(e) => onToggleDocument(doc.id, e.target.checked)}
                  aria-label={`Include ${doc.title} in AI context`}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[#2B5B84]"
                />

                <button
                  type="button"
                  onClick={() => onOpenDocument(doc)}
                  className="min-w-0 flex-1 text-left group"
                >
                  <div className="flex items-center gap-1.5">
                    {doc.doc_type === "image" ? (
                      <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[#2B5B84]" />
                    ) : doc.doc_type === "note" ? (
                      <StickyNote className="h-3.5 w-3.5 shrink-0 text-[#2B5B84]" />
                    ) : (
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[#2B5B84]" />
                    )}
                    <span className="truncate text-xs font-medium text-[#18181B] group-hover:text-[#2B5B84] group-hover:underline">
                      {doc.title}
                    </span>
                  </div>

                  <div className="mt-1.5 flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-[4px] border px-1.5 py-0.5 font-mono text-[9px] font-medium uppercase tracking-[0.06em] ${
                        doc.source_tag === "Client Upload"
                          ? "border-[#D7E3DB] bg-[#F0F5F1] text-[#2D5A3C]"
                          : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
                      }`}
                    >
                      {doc.source_tag}
                    </span>
                    <span className="font-mono text-[10px] text-[#57534E]">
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
