"use client";
import { clsx } from "clsx";
import { Loader2 } from "lucide-react";
import { createContext, useCallback, useContext, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";

export const cx = clsx;

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

export function Button({ variant = "primary", size = "md", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={cx(
        "inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-xl font-medium transition-all duration-150 select-none",
        "active:scale-[.985] disabled:opacity-50 disabled:pointer-events-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-10 px-4 text-sm",
        size === "lg" && "h-12 px-6 text-[15px]",
        variant === "primary" && "bg-brand text-white shadow-[0_1px_1px_rgb(0_0_0/.08),0_8px_20px_-8px_color-mix(in_oklab,var(--color-brand)_65%,transparent)] hover:bg-brand-600",
        variant === "dark" && "bg-ink text-white shadow-[0_1px_2px_rgb(0_0_0/.12)] hover:bg-ink-2",
        variant === "secondary" && "bg-white text-ink border border-line hover:border-ink-3/45 hover:bg-surface-2/40 shadow-[0_1px_2px_rgb(17_17_16/.04)]",
        variant === "ghost" && "text-ink-2 hover:bg-ink/[0.045] hover:text-ink",
        variant === "danger" && "bg-white text-bad border border-red-200/90 hover:bg-red-50/80 hover:border-red-300",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Input({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...p}
      className={cx(
        "h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3.5 text-[15px] text-ink outline-none transition placeholder:text-ink-3/65",
        "hover:border-ink-3/40 focus:border-brand focus:ring-4 focus:ring-brand/12",
        className,
      )}
    />
  );
}

export function Textarea({ className, onChange, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      {...p}
      onChange={(e) => {
        // Auto-expand height cleanly while keeping manual vertical resize handle
        e.currentTarget.style.height = "auto";
        e.currentTarget.style.height = `${Math.min(280, Math.max(68, e.currentTarget.scrollHeight))}px`;
        onChange?.(e);
      }}
      className={cx(
        "min-h-[68px] w-full resize-y rounded-xl border border-line bg-white px-3.5 py-2.5 text-[15px] text-ink outline-none transition placeholder:text-ink-3/65",
        "hover:border-ink-3/40 focus:border-brand focus:ring-4 focus:ring-brand/12",
        className,
      )}
    />
  );
}

export function Select({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...p}
      className={cx("h-10 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition hover:border-ink-3/40 focus:border-brand focus:ring-4 focus:ring-brand/12", className)}
    >
      {children}
    </select>
  );
}

export function Field({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-3">{hint}</span>}
    </label>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-2xl border border-line bg-white shadow-soft", className)}>{children}</div>;
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "ok" | "warn" | "brand" | "bad" | "blue"; children: ReactNode }) {
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        tone === "neutral" && "bg-surface-2 text-ink-2 ring-line",
        tone === "ok" && "bg-emerald-50/90 text-emerald-700 ring-emerald-200/70",
        tone === "warn" && "bg-amber-50/90 text-amber-800 ring-amber-200/70",
        tone === "brand" && "bg-brand-50 text-brand-600 ring-brand/20",
        tone === "bad" && "bg-red-50/90 text-red-700 ring-red-200/70",
        tone === "blue" && "bg-sky-50/90 text-sky-700 ring-sky-200/70",
      )}
    >
      {children}
    </span>
  );
}

export function Switch({ checked, onChange, disabled }: { checked: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cx(
        "relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand",
        checked ? "bg-brand" : "bg-stone-300/90",
      )}
    >
      <span className={cx("size-5 rounded-full bg-white shadow-sm transition-transform", checked ? "translate-x-[18px]" : "translate-x-0.5")} />
    </button>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[]; className?: string }) {
  const stretch = Boolean(className && /\bw-full\b/.test(className));
  return (
    <div className={cx("flex max-w-full flex-wrap gap-0.5 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-line/70", className)}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-center text-xs font-medium transition-all",
            stretch ? "min-w-0 flex-1 truncate" : "shrink-0",
            value === o.value ? "bg-white text-ink shadow-[0_1px_2px_rgb(17_17_16/.08)]" : "text-ink-3 hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Toast ---------- */
type Toast = { id: number; text: string; tone: "ok" | "bad" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "bad") => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: "ok" | "bad" = "ok") => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[100] flex flex-col items-center gap-2 px-4">
        {items.map((t) => (
          <div
            key={t.id}
            className={cx(
              "animate-pop pointer-events-auto rounded-full px-4 py-2.5 text-sm font-medium text-white shadow-lift",
              t.tone === "ok" ? "bg-ink" : "bg-bad",
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.json !== undefined ? { "Content-Type": "application/json", ...init?.headers } : init?.headers,
    body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || "Có lỗi xảy ra");
  return data as T;
}

/* ---------- Platform branding (set by the Super Admin) ---------- */
export type Brand = { name: string; logoUrl: string; slogan?: string; showNameWithLogo?: boolean };
const SiteCtx = createContext<Brand>({ name: "GODA.Frame", logoUrl: "", slogan: "", showNameWithLogo: true });
export const useBrand = () => useContext(SiteCtx);
export function SiteProvider({ value, children }: { value: Brand; children: ReactNode }) {
  return <SiteCtx.Provider value={value}>{children}</SiteCtx.Provider>;
}

export function BrandName({ name, dark }: { name: string; dark?: boolean }) {
  const i = name.indexOf(".");
  return (
    <span className={dark ? "text-white" : "text-ink"}>
      {i > 0 ? <>{name.slice(0, i)}<span className="text-brand">.</span>{name.slice(i + 1)}</> : name}
    </span>
  );
}

export function Logo({ className, dark, brand }: { className?: string; dark?: boolean; brand?: Brand }) {
  const ctx = useBrand();
  const b = brand ?? ctx;
  const showText = !b.logoUrl || b.showNameWithLogo !== false;
  return (
    <span className={cx("inline-flex items-center gap-2.5 font-bold tracking-tight", className)}>
      {b.logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={b.logoUrl}
          alt={b.name}
          className={cx("w-auto shrink-0 object-contain", showText ? "h-9 max-w-[120px]" : "h-8 max-w-[180px]")}
        />
      ) : (
        <span className="relative grid size-8 shrink-0 place-items-center rounded-[10px] bg-ink text-white">
          <span className="absolute inset-[5px] rounded-[6px] border-2 border-brand" />
          <span className="relative text-[13px] font-extrabold">{(b.name[0] || "G").toUpperCase()}</span>
        </span>
      )}
      {showText && (
        <span className="flex flex-col leading-tight">
          <span className="text-[15.5px] font-bold leading-[1.15] tracking-tight">
            <BrandName name={b.name} dark={dark} />
          </span>
          {b.slogan && (
            <span className={cx("mt-0.5 text-[11px] font-normal leading-tight tracking-normal", dark ? "text-white/65" : "text-ink-3")}>
              {b.slogan}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
