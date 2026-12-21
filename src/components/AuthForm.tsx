"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Clock, ExternalLink } from "lucide-react";
import { api, Button, Field, Input } from "./ui";

declare global {
  interface Window {
    turnstile?: {
      render: (
        el: HTMLElement,
        opts: { sitekey: string; theme?: "light" | "dark" | "auto"; callback: (token: string) => void; "expired-callback"?: () => void; "error-callback"?: () => void },
      ) => string;
      reset: (id?: string) => void;
      remove: (id?: string) => void;
    };
  }
}

export function AuthForm({
  mode,
  signupOpen = true,
  turnstileSiteKey = "",
}: {
  mode: "login" | "register";
  signupOpen?: boolean;
  turnstileSiteKey?: string;
}) {
  const next = useSearchParams().get("next");
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const [pendingInfo, setPendingInfo] = useState<{ message: string; contactUrl?: string } | null>(null);
  const [cfToken, setCfToken] = useState("");
  const loadedAt = useRef<number>(Date.now());
  const widgetRef = useRef<HTMLDivElement>(null);
  const widgetId = useRef<string | null>(null);

  useEffect(() => {
    loadedAt.current = Date.now();
    if (!turnstileSiteKey || !widgetRef.current) return;

    let cancelled = false;
    const renderWidget = () => {
      if (cancelled || !widgetRef.current || !window.turnstile || widgetId.current) return;
      widgetId.current = window.turnstile.render(widgetRef.current, {
        sitekey: turnstileSiteKey,
        theme: "light",
        callback: (token) => setCfToken(token),
        "expired-callback": () => setCfToken(""),
        "error-callback": () => setCfToken(""),
      });
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      const existing = document.querySelector<HTMLScriptElement>('script[data-cf-turnstile="1"]');
      if (existing) {
        existing.addEventListener("load", renderWidget);
      } else {
        const s = document.createElement("script");
        s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        s.async = true;
        s.defer = true;
        s.dataset.cfTurnstile = "1";
        s.addEventListener("load", renderWidget);
        document.head.appendChild(s);
      }
    }

    return () => {
      cancelled = true;
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetId.current);
        } catch {}
        widgetId.current = null;
      }
    };
  }, [turnstileSiteKey]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErr("");
    if (turnstileSiteKey && !cfToken) {
      setErr("Vui lòng chờ xác thực bảo mật Cloudflare hoàn tất rồi bấm lại.");
      return;
    }
    setLoading(true);
    const f = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const r = await api<{ redirect?: string; pending?: boolean; message?: string; contactUrl?: string }>(`/api/auth/${mode}`, {
        method: "POST",
        json: {
          ...f,
          cfTurnstileToken: cfToken || undefined,
          elapsedMs: Date.now() - loadedAt.current,
        },
      });
      if (r.pending) {
        setPendingInfo({
          message: r.message || "Tài khoản của bạn đã được ghi nhận và đang chờ quản trị viên phê duyệt.",
          contactUrl: r.contactUrl,
        });
        setLoading(false);
        return;
      }
      const target = next && next.startsWith("/") && !next.startsWith("//") ? next : (r.redirect || "/dashboard");
      window.location.assign(target);
      return;
    } catch (e) {
      setErr((e as Error).message);
      setLoading(false);
      if (widgetId.current && window.turnstile) {
        try {
          window.turnstile.reset(widgetId.current);
        } catch {}
        setCfToken("");
      }
    }
  }

  if (pendingInfo) {
    return (
      <div className="animate-in rounded-2xl border border-amber-200 bg-amber-50/70 p-6">
        <span className="grid size-11 place-items-center rounded-xl bg-amber-100 text-amber-700">
          <Clock className="size-5" />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Đã tiếp nhận đăng ký — Chờ duyệt</h2>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-2">{pendingInfo.message}</p>
        <div className="mt-5 flex flex-wrap gap-2.5">
          {pendingInfo.contactUrl && (
            <a
              href={pendingInfo.contactUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              Liên hệ duyệt nhanh <ExternalLink className="size-3.5" />
            </a>
          )}
          <Link
            href="/login"
            className="inline-flex h-10 items-center rounded-xl border border-line bg-white px-4 text-sm font-medium text-ink transition hover:bg-surface-2"
          >
            Quay lại đăng nhập
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {/* Anti-bot honeypot field (invisible to humans, traps automated bots) */}
      <div aria-hidden="true" className="pointer-events-none fixed -left-[9999px] top-0 h-0 w-0 overflow-hidden opacity-0">
        <label>
          Website
          <input name="website" type="text" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {mode === "register" && (
        <>
          <Field label="Họ và tên">
            <Input name="name" required autoComplete="name" placeholder="Nguyễn Văn An" />
          </Field>
          <Field label="Tổ chức / Doanh nghiệp" hint="Không bắt buộc">
            <Input name="orgName" autoComplete="organization" placeholder="Công ty ABC" />
          </Field>
        </>
      )}
      <Field label="Email">
        <Input name="email" type="email" required autoComplete="email" placeholder="ban@congty.vn" />
      </Field>
      <Field label="Mật khẩu" hint={mode === "register" ? "Tối thiểu 8 ký tự" : undefined}>
        <Input name="password" type="password" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} placeholder="••••••••" />
      </Field>

      {turnstileSiteKey && <div ref={widgetRef} className="min-h-[65px]" />}

      {err && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-bad">{err}</p>}
      <Button type="submit" size="lg" className="w-full" loading={loading}>
        {mode === "login" ? "Đăng nhập" : "Tạo tài khoản miễn phí"}
      </Button>
      <p className="text-center text-sm text-ink-3">
        {mode === "login" ? (
          signupOpen ? <>Chưa có tài khoản? <Link href="/register" className="font-medium text-brand hover:underline">Đăng ký</Link></> : <>Cần tài khoản? Liên hệ quản trị viên.</>
        ) : (
          <>Đã có tài khoản? <Link href="/login" className="font-medium text-brand hover:underline">Đăng nhập</Link></>
        )}
      </p>
    </form>
  );
}
