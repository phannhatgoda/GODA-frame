"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { cx } from "./ui";

type SpeechRec = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult:
    | ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void)
    | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getSpeechCtor(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRec;
    webkitSpeechRecognition?: new () => SpeechRec;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function applyVoiceCommands(text: string): string {
  return text
    .replace(/\s*\b(xuống dòng|dòng mới)\b\s*/gi, "\n")
    .replace(/\s*\b(dấu )?chấm hỏi\b/gi, "?")
    .replace(/\s*\b(dấu )?chấm than\b/gi, "!")
    .replace(/\s*\bhai chấm\b/gi, ":")
    .replace(/\s*\b(dấu chấm|chấm câu)\b/gi, ".")
    .replace(/\s*\bdấu phẩy\b/gi, ",")
    .replace(/[ \t]+([.,!?:])/g, "$1")
    .replace(/([.,!?:])(?=[^\s\n.,!?:])/g, "$1 ")
    .trim();
}

export function VoiceMic({
  onText,
  className,
  label,
}: {
  onText: (chunk: string) => void;
  className?: string;
  label?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<SpeechRec | null>(null);
  const want = useRef(false);
  const cb = useRef(onText);

  useEffect(() => {
    cb.current = onText;
  }, [onText]);

  useEffect(() => {
    const t = setTimeout(() => setSupported(Boolean(getSpeechCtor())), 0);
    return () => {
      clearTimeout(t);
      want.current = false;
      rec.current?.abort();
    };
  }, []);

  const stop = useCallback(() => {
    want.current = false;
    rec.current?.stop();
    setListening(false);
  }, []);

  const start = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setErr("Trình duyệt chưa hỗ trợ giọng nói (dùng Chrome/Edge/Safari).");
      return;
    }
    setErr(null);
    const r = new Ctor();
    r.lang = "vi-VN";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let fin = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) fin += e.results[i][0].transcript;
      }
      if (fin.trim()) cb.current(applyVoiceCommands(fin));
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        want.current = false;
        setErr("Chưa cấp quyền micro trên trình duyệt.");
      }
    };
    r.onend = () => {
      if (want.current) {
        try {
          r.start();
          return;
        } catch {}
      }
      setListening(false);
    };
    rec.current = r;
    want.current = true;
    try {
      r.start();
      setListening(true);
    } catch {
      setListening(false);
    }
  }, []);

  if (!supported) return null;

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={listening ? stop : start}
        title={listening ? "Dừng ghi giọng nói" : "Nói tiếng Việt để ra lệnh cho AI"}
        className={cx(
          "inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition",
          listening
            ? "animate-pulse border-red-400 bg-red-50 text-red-600"
            : "border-line bg-white text-ink-2 hover:border-brand/45 hover:text-brand",
          className,
        )}
      >
        {listening ? <MicOff className="size-3.5" /> : <Mic className="size-3.5" />}
        {label ? <span>{listening ? "Đang nghe…" : label}</span> : listening && <span>Đang nghe…</span>}
      </button>
      {err && <span className="mt-1 text-[10.5px] text-bad">{err}</span>}
    </div>
  );
}
