"use client";

import { ExternalLink, FileText, Image as ImageIcon, StickyNote, X } from "lucide-react";
import type { CaseDocumentRecord } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { formatTabularDate } from "@/lib/ui/format";

function formatFileSize(bytes: number): string {
  if (!bytes || bytes < 1024) return `${Math.max(1, bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function DocumentReaderModal({
  doc,
  caseId,
  onToggleSelected,
  onClose,
}: {
  doc: CaseDocumentRecord | null;
  caseId: string;
  onToggleSelected: (docId: string, nextValue: boolean) => void;
  onClose: () => void;
}) {
  if (!doc) return null;

  const hasStoredBinary = Boolean(doc.storage_path);
  const fileUrl = `/api/lawyer/cases/${caseId}/documents/${doc.id}/file`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#18181B]/25 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Document Reader: ${doc.title}`}
        className="flex max-h-[88vh] w-full max-w-2xl flex-col rounded-[6px] border border-[#E5E4E0] bg-[#FFFFFF]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E5E4E0] bg-[#F9F8F6] px-5 py-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] text-[#2B5B84]">
              {doc.doc_type === "image" ? (
                <ImageIcon className="h-4 w-4" />
              ) : doc.doc_type === "note" ? (
                <StickyNote className="h-4 w-4" />
              ) : (
                <FileText className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <MicroLabel>SOURCE READER</MicroLabel>
                <span
                  className={`rounded-[4px] border px-2 py-0.5 font-mono text-[10px] uppercase ${
                    doc.source_tag === "Client Upload"
                      ? "border-[#D7E3DB] bg-[#F0F5F1] text-[#2D5A3C]"
                      : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
                  }`}
                >
                  {doc.source_tag}
                </span>
              </div>
              <h2 className="mt-1 truncate text-base font-semibold text-[#18181B]">
                {doc.title}
              </h2>
              <p className="mt-0.5 font-mono text-[11px] text-[#57534E]">
                {doc.mime_type} · {formatFileSize(doc.file_size_bytes)} · Added{" "}
                {formatTabularDate(doc.created_at)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close document reader"
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] p-1.5 text-[#57534E] hover:bg-[#F9F8F6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {hasStoredBinary && doc.doc_type === "image" && (
            <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={fileUrl}
                alt={doc.title}
                className="mx-auto max-h-96 rounded-[4px] object-contain"
              />
            </div>
          )}

          {hasStoredBinary && doc.doc_type === "pdf" && (
            <div className="flex items-center justify-between rounded-[4px] border border-[#E5E4E0] bg-[#EFF4F8] px-4 py-2.5 text-xs">
              <span className="text-[#18181B]">
                Original PDF binary stored in private counsel vault.
              </span>
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-medium text-[#2B5B84] hover:underline"
              >
                Open Raw File
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          <div className="rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] p-4">
            <MicroLabel className="mb-2 block">EXTRACTED RECORD &amp; CASE TEXT</MicroLabel>
            <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-[#18181B]">
              {doc.content_text}
            </pre>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-[#E5E4E0] bg-[#F9F8F6] px-5 py-3">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#18181B]">
            <input
              type="checkbox"
              checked={Boolean(doc.selected_for_ai)}
              onChange={(e) => onToggleSelected(doc.id, e.target.checked)}
              className="h-4 w-4 accent-[#2B5B84]"
            />
            Include this source in AI Talk context
          </label>

          <button
            type="button"
            onClick={onClose}
            className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-4 py-1.5 text-xs font-medium text-[#18181B] hover:bg-[#F9F8F6]"
          >
            Close Reader
          </button>
        </div>
      </div>
    </div>
  );
}
