"use client";

import { useEffect, useState } from "react";
import {
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCw,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { MicroLabel } from "@/components/ui/MicroLabel";

export interface SignedDocumentItem {
  id: string;
  documentType: "bar_certificate" | "govt_id";
  originalFilename: string;
  mimeType: "application/pdf" | "image/jpeg" | "image/png";
  fileSizeBytes: number;
  sha256Checksum: string;
  uploadedAt: string;
  signedUrl: string;
  expiresAt: string;
  ttlSeconds: number;
}

export function DocumentViewer({ profileId }: { profileId: string }) {
  const [documents, setDocuments] = useState<SignedDocumentItem[]>([]);
  const [activeType, setActiveType] = useState<"bar_certificate" | "govt_id">(
    "bar_certificate"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);

  async function refreshSignedDocuments() {
    setLoading(true);
    setError(null);
    setZoom(1);
    setRotation(0);

    try {
      const res = await fetch(`/api/admin/lawyers/${profileId}/documents`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Failed to generate 5-minute signed URLs.");
        setDocuments([]);
        return;
      }

      setDocuments(data.documents ?? []);
      if (data.expiresAt) {
        setSecondsLeft(
          Math.max(0, Math.floor((Date.parse(data.expiresAt) - Date.now()) / 1000))
        );
      }
    } catch {
      setError("Network error requesting signed document URLs.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      try {
        const res = await fetch(`/api/admin/lawyers/${profileId}/documents`, {
          cache: "no-store",
        });
        const data = await res.json();
        if (!active) return;

        if (!res.ok) {
          setError(data.error ?? "Failed to generate 5-minute signed URLs.");
          setDocuments([]);
          return;
        }

        setDocuments(data.documents ?? []);
        if (data.expiresAt) {
          setSecondsLeft(
            Math.max(0, Math.floor((Date.parse(data.expiresAt) - Date.now()) / 1000))
          );
        }
      } catch {
        if (active) {
          setError("Network error requesting signed document URLs.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [profileId]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft]);

  const activeDoc =
    documents.find((d) => d.documentType === activeType) ?? documents[0] ?? null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E4E0] bg-[#F9F8F6] px-4 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveType("bar_certificate");
              setZoom(1);
              setRotation(0);
            }}
            className={`rounded-[4px] border px-2.5 py-1 text-xs font-medium ${
              activeDoc?.documentType === "bar_certificate"
                ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
            }`}
          >
            01 · Bar ID / COP
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveType("govt_id");
              setZoom(1);
              setRotation(0);
            }}
            className={`rounded-[4px] border px-2.5 py-1 text-xs font-medium ${
              activeDoc?.documentType === "govt_id"
                ? "border-[#2B5B84] bg-[#EFF4F8] text-[#2B5B84]"
                : "border-[#E5E4E0] bg-[#FFFFFF] text-[#57534E]"
            }`}
          >
            02 · Govt Photo ID
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-[#57534E]">
            {secondsLeft > 0
              ? `SIGNED URL · ${mins}m ${String(secs).padStart(2, "0")}s`
              : "SIGNED URL EXPIRED"}
          </span>
          <button
            type="button"
            onClick={refreshSignedDocuments}
            title="Refresh 5-minute signed URLs"
            className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] px-2 py-1 text-[11px] font-medium text-[#18181B] hover:bg-[#F9F8F6]"
          >
            <RefreshCw className="h-3 w-3" />
            Refresh
          </button>
        </div>
      </div>

      {/* Viewer Toolbar */}
      {activeDoc && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E4E0] px-4 py-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-3.5 w-3.5 shrink-0 text-[#57534E]" />
            <span className="truncate font-medium text-[#18181B]">
              {activeDoc.originalFilename}
            </span>
            <span className="font-mono text-[10px] text-[#57534E]">
              ({activeDoc.mimeType})
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {activeDoc.mimeType !== "application/pdf" && (
              <>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
                  className="rounded-[4px] border border-[#E5E4E0] p-1 text-[#57534E] hover:bg-[#F9F8F6]"
                  title="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>
                <span className="w-11 text-center font-mono text-[10px] text-[#18181B]">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                  className="rounded-[4px] border border-[#E5E4E0] p-1 text-[#57534E] hover:bg-[#F9F8F6]"
                  title="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRotation((r) => (r + 90) % 360)}
                  className="rounded-[4px] border border-[#E5E4E0] p-1 text-[#57534E] hover:bg-[#F9F8F6]"
                  title="Rotate 90 degrees"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                </button>
              </>
            )}

            <a
              href={activeDoc.signedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-[4px] border border-[#E5E4E0] px-2 py-1 text-[11px] font-medium text-[#2B5B84] hover:bg-[#EFF4F8]"
            >
              Open
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}

      {/* Viewport */}
      <div className="relative h-[360px] overflow-auto bg-[#F9F8F6] p-4">
        {loading ? (
          <div className="flex h-full items-center justify-center">
            <MicroLabel>MINTING 5-MINUTE SIGNED URLS...</MicroLabel>
          </div>
        ) : error ? (
          <div className="flex h-full items-center justify-center p-4 text-center text-xs text-[#8C3B32]">
            {error}
          </div>
        ) : !activeDoc ? (
          <div className="flex h-full items-center justify-center text-xs text-[#57534E]">
            No document file found for this entry.
          </div>
        ) : secondsLeft === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
            <MicroLabel>5-MINUTE SIGNED ACCESS EXPIRED</MicroLabel>
            <button
              type="button"
              onClick={refreshSignedDocuments}
              className="rounded-[4px] bg-[#2B5B84] px-3 py-1.5 text-xs font-medium text-[#FFFFFF]"
            >
              Generate Fresh Signed URLs
            </button>
          </div>
        ) : activeDoc.mimeType === "application/pdf" ? (
          <iframe
            src={activeDoc.signedUrl}
            title={activeDoc.originalFilename}
            className="h-full w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF]"
          />
        ) : (
          <div className="flex min-h-full items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={activeDoc.signedUrl}
              alt={activeDoc.originalFilename}
              style={{
                transform: `scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: "center center",
              }}
              className="max-h-[320px] max-w-full rounded-[4px] border border-[#E5E4E0] bg-[#FFFFFF] object-contain transition-transform duration-150"
            />
          </div>
        )}
      </div>

      {activeDoc && (
        <div className="border-t border-[#E5E4E0] bg-[#FFFFFF] px-4 py-2 font-mono text-[10px] text-[#57534E]">
          SHA-256: {activeDoc.sha256Checksum}
        </div>
      )}
    </div>
  );
}
