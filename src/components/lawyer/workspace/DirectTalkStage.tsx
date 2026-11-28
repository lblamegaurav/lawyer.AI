"use client";

import { Check, CheckCheck, Paperclip, User } from "lucide-react";
import type { CaseShowcaseRecord } from "@/lib/auth/lawyer-session";
import type { CaseClientMessage } from "@/lib/cases/types";
import { MicroLabel } from "@/components/ui/MicroLabel";
import { WorkspacePillInputBar } from "@/components/lawyer/workspace/WorkspacePillInputBar";
import { formatTabularDate, formatTimeShort } from "@/lib/ui/format";

export function DirectTalkStage({
  caseItem,
  messages,
  onSendMessage,
  onOpenAttachment,
}: {
  caseItem: CaseShowcaseRecord;
  messages: CaseClientMessage[];
  onSendMessage: (body: string) => Promise<void>;
  onOpenAttachment: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E5E4E0] bg-[#FFFFFF] px-5 py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E5E4E0] bg-[#F9F8F6] text-[#2B5B84]">
            <User className="h-4 w-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#18181B]">
              {caseItem.client_name}
            </div>
            <div className="font-mono text-[10px] text-[#57534E]">
              {caseItem.client_city} · CLIENT CHANNEL (ATTORNEY-CLIENT PRIVILEGED)
            </div>
          </div>
        </div>
        <MicroLabel>DIRECT THREAD</MicroLabel>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
        {messages.map((msg) => {
          const isLawyer = msg.sender === "lawyer";
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isLawyer ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[82%] rounded-[6px] border p-3.5 ${
                  isLawyer
                    ? "border-[#2B5B84]/35 bg-[#EFF4F8]"
                    : "border-[#E5E4E0] bg-[#FFFFFF]"
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-4">
                  <span className="text-[11px] font-semibold text-[#18181B]">
                    {msg.senderName}
                  </span>
                  <span className="font-mono text-[10px] text-[#57534E]">
                    {formatTabularDate(msg.createdAt)} · {formatTimeShort(msg.createdAt)}
                  </span>
                </div>

                <p className="text-sm leading-relaxed text-[#18181B]">{msg.body}</p>

                {msg.attachmentTitle && (
                  <div className="mt-2 inline-flex items-center gap-1.5 rounded-[4px] border border-[#E5E4E0] bg-[#F9F8F6] px-2.5 py-1 font-mono text-[11px] text-[#2B5B84]">
                    <Paperclip className="h-3 w-3" />
                    {msg.attachmentTitle}
                  </div>
                )}

                {isLawyer && (
                  <div className="mt-1.5 flex items-center justify-end gap-1 font-mono text-[10px] text-[#2B5B84]">
                    {msg.readStatus === "Read" ? (
                      <CheckCheck className="h-3 w-3" />
                    ) : (
                      <Check className="h-3 w-3" />
                    )}
                    {msg.readStatus}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="border-t border-[#E5E4E0] bg-[#F9F8F6] px-5 py-3">
        <WorkspacePillInputBar
          placeholder={`Write a direct message to ${caseItem.client_name}...`}
          onSubmit={onSendMessage}
          onOpenAttachment={onOpenAttachment}
        />
      </div>
    </div>
  );
}
