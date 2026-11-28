"use client";

import { useState } from "react";
import { Check, CheckCheck, Paperclip, Trash2, User } from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseClientMessage } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { WorkspacePillInputBar } from "@/components/lawyer/workspace/WorkspacePillInputBar";
import { formatTabularDate, formatTimeShort } from "@/lib/ui/format";

export function DirectTalkStage({
  caseItem,
  messages,
  onSendMessage,
  onDeleteMessage,
  onOpenAttachment,
}: {
  caseItem: CaseShowcaseRecord;
  messages: CaseClientMessage[];
  onSendMessage: (body: string) => Promise<void>;
  onDeleteMessage: (
    messageId: string,
    mode: "for_me" | "for_everyone"
  ) => Promise<void>;
  onOpenAttachment: () => void;
}) {
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const visibleMessages = messages.filter((m) => !m.deletedForLawyer);

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#dfd7ca] bg-[#ffffff] px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#dfd7ca] bg-[#faf8f5] text-[#2c1e16]">
            <User className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#14110f]">
              {caseItem.client_name}
            </div>
            <div className="font-mono text-[10px] text-[#6e5d53]">
              {caseItem.client_city} · CLIENT CHANNEL (ATTORNEY-CLIENT PRIVILEGED)
            </div>
          </div>
        </div>
        <MicroLabel>DIRECT THREAD</MicroLabel>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {visibleMessages.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#dfd7ca] bg-[#ffffff] p-8 text-center text-xs text-[#6e5d53]">
            No active messages in this thread yet. Messages persist across sessions.
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isLawyer = msg.sender === "lawyer";
            const isDeletedAll = Boolean(msg.deletedForEveryone);
            const menuOpen = menuOpenId === msg.id;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isLawyer ? "items-end" : "items-start"}`}
              >
                <div
                  className={`relative max-w-[82%] rounded-xl border p-3.5 ${
                    isLawyer
                      ? "border-[#2c1e16]/35 bg-[#f2ede4]"
                      : "border-[#dfd7ca] bg-[#ffffff]"
                  }`}
                >
                  <div className="mb-1 flex items-center justify-between gap-4">
                    <span className="text-[11px] font-semibold text-[#14110f]">
                      {msg.senderName}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] text-[#6e5d53]">
                        {formatTabularDate(msg.createdAt)} ·{" "}
                        {formatTimeShort(msg.createdAt)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setMenuOpenId(menuOpen ? null : msg.id)
                        }
                        aria-label="Message delete options"
                        className="rounded p-0.5 text-[#6e5d53] hover:bg-[#faf8f5] hover:text-[#991b1b]"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  {menuOpen && (
                    <div className="mb-2 flex flex-wrap gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#ffffff] p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpenId(null);
                          void onDeleteMessage(msg.id, "for_me");
                        }}
                        className="rounded px-2 py-1 text-[11px] font-medium text-[#6e5d53] hover:bg-[#faf8f5] hover:text-[#14110f]"
                      >
                        Delete for me
                      </button>
                      {isLawyer && !isDeletedAll && (
                        <button
                          type="button"
                          onClick={() => {
                            setMenuOpenId(null);
                            void onDeleteMessage(msg.id, "for_everyone");
                          }}
                          className="rounded px-2 py-1 text-[11px] font-medium text-[#991b1b] hover:bg-[#fef2f2]"
                        >
                          Delete for everyone
                        </button>
                      )}
                    </div>
                  )}

                  {isDeletedAll ? (
                    <p className="text-xs italic text-[#6e5d53]">
                      Message deleted
                    </p>
                  ) : (
                    <p className="text-sm leading-relaxed text-[#14110f] whitespace-pre-wrap">
                      {msg.body}
                    </p>
                  )}

                  {!isDeletedAll && msg.attachmentTitle && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#dfd7ca] bg-[#faf8f5] px-2.5 py-1 font-mono text-[11px] text-[#2c1e16]">
                      <Paperclip className="h-3 w-3" />
                      {msg.attachmentTitle}
                    </div>
                  )}

                  {isLawyer && !isDeletedAll && (
                    <div className="mt-1.5 flex items-center justify-end gap-1 font-mono text-[10px] text-[#2c1e16]">
                      {msg.readStatus === "Read" ? (
                        <CheckCheck className="h-3 w-3 text-[#166534]" />
                      ) : (
                        <Check className="h-3 w-3" />
                      )}
                      {msg.readStatus}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="border-t border-[#dfd7ca] bg-[#faf8f5] px-5 py-3">
        <WorkspacePillInputBar
          placeholder={`Write a direct message to ${caseItem.client_name}...`}
          onSubmit={onSendMessage}
          onOpenAttachment={onOpenAttachment}
        />
      </div>
    </div>
  );
}
