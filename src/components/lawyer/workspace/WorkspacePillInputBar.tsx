"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUp, Mic, MicOff, Plus } from "lucide-react";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionInstanceLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

export function WorkspacePillInputBar({
  placeholder,
  disabled = false,
  onSubmit,
  onOpenAttachment,
}: {
  placeholder: string;
  disabled?: boolean;
  onSubmit: (text: string) => Promise<void> | void;
  onOpenAttachment: () => void;
}) {
  const [value, setValue] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [listening, setListening] = useState(false);
  const [micNote, setMicNote] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstanceLike | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [value]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  async function submitText() {
    const trimmed = value.trim();
    if (!trimmed || submitting || disabled) return;
    setSubmitting(true);
    try {
      await onSubmit(trimmed);
      setValue("");
    } finally {
      setSubmitting(false);
    }
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void submitText();
    }
  }

  function toggleVoiceDictation() {
    setMicNote(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;

    if (!SpeechRec) {
      setMicNote("Voice dictation is unavailable in this browser; please type directly.");
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-IN";
      rec.onresult = (event) => {
        const spoken: string[] = [];
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const item = event.results[i];
          if (item && item[0]?.transcript) {
            spoken.push(item[0].transcript.trim());
          }
        }
        const chunk = spoken.join(" ").trim();
        if (chunk) {
          setValue((prev) => (prev.trim() ? `${prev.trim()} ${chunk}` : chunk));
        }
      };
      rec.onerror = () => {
        setListening(false);
        setMicNote("Microphone permission denied or speech capture failed.");
      };
      rec.onend = () => {
        setListening(false);
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setMicNote("Could not start Web Speech recognition.");
    }
  }

  return (
    <div className="space-y-1.5">
      {listening && (
        <div className="flex items-center gap-2 px-3 font-mono text-[10px] uppercase tracking-[0.1em] text-[#2c1e16]">
          <span className="h-2 w-2 rounded-full bg-[#2c1e16] animate-pulse" />
          Listening via microphone (en-IN)... click mic to stop
        </div>
      )}
      {micNote && !listening && (
        <div className="px-3 text-[11px] text-[#2c1e16]">{micNote}</div>
      )}

      <div className="flex items-end gap-2 rounded-full border border-[#dfd7ca] bg-[#ffffff] px-2.5 py-2">
        <button
          type="button"
          onClick={onOpenAttachment}
          disabled={disabled}
          aria-label="Attach case file or note"
          title="Attach Document or Lawyer Note"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#dfd7ca] bg-[#faf8f5] text-[#14110f] transition-colors hover:border-[#2c1e16] hover:bg-[#f2ede4] hover:text-[#2c1e16] disabled:opacity-50"
        >
          <Plus className="h-4 w-4" />
        </button>

        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled || submitting}
          placeholder={placeholder}
          className="max-h-32 min-h-[24px] flex-1 resize-none bg-transparent py-1.5 text-sm text-[#14110f] placeholder:text-[#6e5d53] focus:outline-none"
        />

        <button
          type="button"
          onClick={toggleVoiceDictation}
          disabled={disabled}
          aria-label={listening ? "Stop voice dictation" : "Start voice dictation"}
          title={listening ? "Stop recording" : "Voice dictation (Web Speech API)"}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
            listening
              ? "border-[#2c1e16] bg-[#f2ede4] text-[#2c1e16] animate-pulse"
              : "border-[#dfd7ca] bg-[#ffffff] text-[#6e5d53] hover:bg-[#faf8f5] hover:text-[#14110f]"
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>

        <button
          type="button"
          onClick={() => void submitText()}
          disabled={disabled || submitting || !value.trim()}
          aria-label="Send"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#2c1e16] text-[#ffffff] transition-colors hover:bg-[#261811] disabled:opacity-45"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
