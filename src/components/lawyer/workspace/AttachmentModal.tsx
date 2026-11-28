"use client";

import { useState, type FormEvent } from "react";
import { FileUp, StickyNote, X } from "lucide-react";
import type { CaseDocumentRecord } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";

export function AttachmentModal({
  open,
  caseId,
  onAdded,
  onClose,
}: {
  open: boolean;
  caseId: string;
  onAdded: (doc: CaseDocumentRecord) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"file" | "note">("file");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [contentText, setContentText] = useState("");
  const [sourceTag, setSourceTag] = useState<"Lawyer Note" | "Client Upload">(
    "Lawyer Note"
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "file") {
        if (!file) {
          setError("Choose a PDF, JPG, PNG, or TXT file (max 5 MB).");
          setSubmitting(false);
          return;
        }
        const formData = new FormData();
        formData.set("file", file);
        if (title.trim()) formData.set("title", title.trim());
        formData.set("sourceTag", sourceTag);

        const res = await fetch(`/api/lawyer/cases/${caseId}/documents`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to upload attachment.");
          return;
        }
        onAdded(data.document as CaseDocumentRecord);
      } else {
        const res = await fetch(`/api/lawyer/cases/${caseId}/documents`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            contentText: contentText.trim(),
            sourceTag,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error ?? "Failed to save case note.");
          return;
        }
        onAdded(data.document as CaseDocumentRecord);
      }

      setFile(null);
      setTitle("");
      setContentText("");
      onClose();
    } catch {
      setError("Network error adding case source.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#14110f]/25 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Attach Case Document or Note"
        className="w-full max-w-lg rounded-xl border border-[#dfd7ca] bg-[#ffffff]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#dfd7ca] bg-[#faf8f5] px-5 py-4">
          <div>
            <MicroLabel>CASE SOURCES</MicroLabel>
            <h2 className="mt-0.5 text-base font-semibold text-[#14110f]">
              Attach File or Add Counsel Note
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close attachment modal"
            className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-1.5 text-[#6e5d53]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 border-b border-[#dfd7ca]">
          <button
            type="button"
            onClick={() => {
              setMode("file");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 py-2.5 text-xs font-medium ${
              mode === "file"
                ? "border-b-2 border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16]"
                : "text-[#6e5d53] hover:bg-[#faf8f5]"
            }`}
          >
            <FileUp className="h-3.5 w-3.5" />
            Upload File (PDF / DOCX / Image / TXT)
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("note");
              setError(null);
            }}
            className={`flex items-center justify-center gap-2 border-l border-[#dfd7ca] py-2.5 text-xs font-medium ${
              mode === "note"
                ? "border-b-2 border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16]"
                : "text-[#6e5d53] hover:bg-[#faf8f5]"
            }`}
          >
            <StickyNote className="h-3.5 w-3.5" />
            Write Case Note
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(["Lawyer Note", "Client Upload"] as const).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSourceTag(tag)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  sourceTag === tag
                    ? "border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16]"
                    : "border-[#dfd7ca] bg-[#ffffff] text-[#6e5d53]"
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {mode === "file" ? (
            <div key="attach-mode-file" className="space-y-4">
              <div>
                <label
                  htmlFor="attach-file-input"
                  className="mb-1.5 block text-xs font-medium text-[#14110f]"
                >
                  Select Document (PDF, DOCX, JPG, PNG, TXT · Max 5 MB)
                </label>
                <input
                  key="attach-file-input"
                  id="attach-file-input"
                  type="file"
                  accept=".pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,.md,.csv"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                  className="w-full rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-3 py-2 text-xs text-[#14110f]"
                />
              </div>
              <div>
                <label
                  htmlFor="attach-file-title"
                  className="mb-1.5 block text-xs font-medium text-[#14110f]"
                >
                  Custom Title (optional)
                </label>
                <input
                  key="attach-file-title"
                  id="attach-file-title"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Supplementary_Affidavit.pdf"
                  className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2 text-xs text-[#14110f]"
                />
              </div>
            </div>
          ) : (
            <div key="attach-mode-note" className="space-y-4">
              <div>
                <label
                  htmlFor="attach-note-title"
                  className="mb-1.5 block text-xs font-medium text-[#14110f]"
                >
                  Note Title
                </label>
                <input
                  key="attach-note-title"
                  id="attach-note-title"
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Cross_Examination_Points"
                  className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2 text-xs text-[#14110f]"
                />
              </div>
              <div>
                <label
                  htmlFor="attach-note-content"
                  className="mb-1.5 block text-xs font-medium text-[#14110f]"
                >
                  Note Contents (indexed immediately for AI Talk)
                </label>
                <textarea
                  key="attach-note-content"
                  id="attach-note-content"
                  rows={5}
                  required
                  value={contentText}
                  onChange={(e) => setContentText(e.target.value)}
                  placeholder="Enter statutory citations, factual points, or oral argument outline..."
                  className="w-full rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-3 py-2 text-xs leading-relaxed text-[#14110f]"
                />
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#fecaca] bg-[#fef2f2] px-3 py-2 text-xs text-[#991b1b]">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#dfd7ca] bg-[#ffffff] px-4 py-2 text-xs font-medium text-[#14110f]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#2c1e16] px-4 py-2 text-xs font-medium text-[#ffffff] hover:bg-[#261811] disabled:opacity-50"
            >
              {submitting ? "Adding Source..." : "Add to Case Sources"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
