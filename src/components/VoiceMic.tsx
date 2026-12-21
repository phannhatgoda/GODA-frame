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
  value,
  onValueChange,
  onText,
  className,
  label,
}: {
  /** Current input value — when paired with `onValueChange`, spoken words stream live in real time! */
  value?: string;
  onValueChange?: (fullText: string) => void;
  /** Legacy callback if caller only wants finalized chunks */
  onText?: (chunk: string) => void;
  className?: string;
  label?: string;
}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [livePreview, setLivePreview] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const rec = useRef<SpeechRec | null>(null);
  const want = useRef(false);

  const valueRef = useRef(value ?? "");
  const onValueRef = useRef(onValueChange);
  const onTextRef = useRef(onText);
  const baseTextRef = useRef("");
  const committedRef = useRef("");

  useEffect(() => {
    valueRef.current = value ?? "";
  }, [value]);
  useEffect(() => {
    onValueRef.current = onValueChange;
    onTextRef.current = onText;
  }, [onValueChange, onText]);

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
    setLivePreview("");
  }, []);

  const start = useCallback(async () => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setErr("Trình duyệt chưa hỗ trợ giọng nói (hãy dùng Chrome, Edge hoặc Safari).");
      return;
    }
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setErr("Micro chỉ hoạt động trên kết nối HTTPS hoặc localhost.");
      return;
    }
    setErr(null);

    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((tr) => tr.stop());
      } catch (e) {
        const name = (e as DOMException)?.name;
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setErr("Trình duyệt đang chặn micro — bấm biểu tượng cài đặt bên trái thanh địa chỉ → Cho phép Micro.");
        } else if (name === "NotFoundError") {
          setErr("Không tìm thấy micro trên thiết bị.");
        } else {
          setErr("Không thể mở micro.");
        }
        return;
      }
    }

    // Snapshot existing text so interim + final speech streams cleanly right after it
    baseTextRef.current = valueRef.current.trim();
    committedRef.current = "";

    const r = new Ctor();
    r.lang = "vi-VN";
    r.continuous = true;
    r.interimResults = true;

    r.onresult = (e) => {
      let allFinal = "";
      let interim = "";
      for (let i = 0; i < e.results.length; i++) {
        const seg = e.results[i][0].transcript;
        if (e.results[i].isFinal) allFinal += seg;
        else interim += seg;
      }

      const combinedSession = applyVoiceCommands(`${allFinal} ${interim}`.trim());
      setLivePreview(interim.trim());

      if (onValueRef.current) {
        const prefix = [baseTextRef.current, committedRef.current].filter(Boolean).join(" ");
        const full = [prefix, combinedSession].filter(Boolean).join(" ").trim();
        onValueRef.current(full);
      } else if (onTextRef.current) {
        // Fallback for callers using onText only
        let newFin = "";
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) newFin += e.results[i][0].transcript;
        }
        if (newFin.trim()) onTextRef.current(applyVoiceCommands(newFin));
      }
    };

    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        want.current = false;
        setListening(false);
        setLivePreview("");
        setErr("Quyền micro bị từ chối — bấm biểu tượng cài đặt bên trái thanh địa chỉ để bật Micro.");
      } else if (e.error === "network") {
        setErr("Mất kết nối tới dịch vụ nhận giọng nói.");
      }
    };

    r.onend = () => {
      setLivePreview("");
      if (want.current) {
        // Commit current value before browser auto-restarts continuous session
        baseTextRef.current = valueRef.current.trim();
        committedRef.current = "";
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
      want.current = false;
      setListening(false);
      setErr("Không khởi động được nhận diện giọng nói.");
    }
  }, []);

  if (!supported) return null;

  return (
    <div className="inline-flex flex-col items-end">
      <button
        type="button"
        onClick={listening ? stop : () => void start()}
        title={listening ? "Dừng ghi giọng nói" : "Nói tiếng Việt để ra lệnh cho AI"}
        className={cx(
          "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-medium transition",
          listening
            ? "border-red-400 bg-red-50 text-red-600 shadow-[0_0_0_3px_rgba(239,68,68,0.14)]"
            : "border-line bg-white text-ink-2 hover:border-brand/45 hover:text-brand",
          className,
        )}
      >
        {listening ? (
          <>
            <span className="size-2 animate-ping rounded-full bg-red-500" />
            <MicOff className="size-3.5" />
            <span>{label ? "Đang nghe (bấm dừng)" : "Đang nghe…"}</span>
          </>
        ) : (
          <>
            <Mic className="size-3.5" />
            {label && <span>{label}</span>}
          </>
        )}
      </button>
      {listening && livePreview && !onValueChange && (
        <span className="mt-1 max-w-[260px] truncate text-[11px] text-ink-3">“{livePreview}…”</span>
      )}
      {err && <span className="mt-1 max-w-[280px] text-right text-[10.5px] leading-snug text-bad">{err}</span>}
    </div>
  );
}
