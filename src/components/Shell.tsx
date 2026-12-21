"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Bot, Check, Code2, Crown, Database, ExternalLink, Palette, Globe, LayoutGrid, LogOut, Moon, Package, Plus, ScrollText, Shield, Sparkles, Sun, UserRound, Users, Layers, X } from "lucide-react";
import { api, Button, cx, Logo, useToast } from "./ui";
import { AdminPwaBar } from "./admin/AdminPwaBar";
import type { UpgradeSettings } from "@/lib/siteTypes";

export interface ShellPlanInfo {
  currentId: string;
  currentName: string;
  usedCampaigns: number;
  maxCampaigns: number;
  expiresAt?: number | null;
  isTrial?: boolean;
  isExpired?: boolean;
  plans: Array<{
    id: string;
    name: string;
    price: string;
    description: string;
    maxCampaigns: number;
    maxStorageMB: number;
    invitation: boolean;
    customDomain: boolean;
    whiteLabel: boolean;
    removeBranding: boolean;
  }>;
  upgrade: UpgradeSettings;
}

const ICONS = { bot: Bot, database: Database, palette: Palette, package: Package, globe: Globe, code: Code2, grid: LayoutGrid, plus: Plus, user: UserRound, shield: Shield, users: Users, layers: Layers, chart: BarChart3, log: ScrollText };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export function Shell({
  nav,
  user,
  children,
  area,
  planInfo,
}: {
  nav: NavItem[];
  user: { name: string; email: string; role: string };
  children: React.ReactNode;
  area: "user" | "admin";
  planInfo?: ShellPlanInfo;
}) {
  const path = usePathname();
  const router = useRouter();
  const toast = useToast();
  const [dark, setDark] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [upgradingId, setUpgradingId] = useState<string | null>(null);

  async function autoUpgrade(planId: string) {
    setUpgradingId(planId);
    try {
      const res = await api<{ name: string }>("/api/me/upgrade", { method: "POST", json: { planId } });
      toast(`Đã nâng cấp thành công lên gói ${res.name}!`);
      setPlanOpen(false);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setUpgradingId(null);
    }
  }

  useEffect(() => {
    try {
      const saved = localStorage.getItem("goda_ui_theme");
      if (saved === "dark") setDark(true);
    } catch {}
  }, []);

  function toggleTheme() {
    setDark((v) => {
      const next = !v;
      try {
        localStorage.setItem("goda_ui_theme", next ? "dark" : "light");
      } catch {}
      return next;
    });
  }

  const active = (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }
  const isAdmin = user.role !== "user";
  const adminShell = area === "admin";

  return (
    <div className={cx("min-h-dvh transition-colors lg:pl-64", dark ? "goda-dark bg-[#111111]" : "bg-[#F7F6F3]")}>
      {/* GODA Design System v1.0 Charcoal Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/10 bg-[#171717] px-4 py-5 text-white lg:flex">
        <div className="flex items-center justify-between px-2">
          <Link href="/"><Logo dark /></Link>
          <button
            type="button"
            onClick={toggleTheme}
            title={dark ? "Chuyển sang giao diện sáng" : "Chuyển sang giao diện tối"}
            className="cursor-pointer rounded-lg border border-white/10 bg-[#242424] p-1.5 text-white/75 transition hover:border-[#F0B55C]/50 hover:text-[#F0B55C]"
          >
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
        </div>

        <div className="mx-2 mt-3.5 inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#242424] px-2.5 py-1 text-[11px] font-medium text-[#F0B55C] ring-1 ring-inset ring-white/10">
          <span className="size-1.5 rounded-full bg-[#F0B55C]" />
          {adminShell ? "Quản trị hệ thống" : "Không gian làm việc"}
        </div>

        <nav className="mt-5 flex-1 space-y-0.5 overflow-y-auto">
          {nav.map((n) => {
            const I = ICONS[n.icon];
            const isActive = active(n);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition",
                  isActive
                    ? "bg-[#7A4B1C] font-semibold text-white"
                    : "font-medium text-white/70 hover:bg-[#242424] hover:text-white",
                )}
              >
                <I className={cx("size-[17px]", isActive ? "text-[#F4C77E]" : "text-white/50")} />
                {n.label}
              </Link>
            );
          })}
          {isAdmin && (
            <div className="mt-4 border-t border-white/10 pt-3.5">
              <div className="px-3 pb-1 text-[11px] font-medium text-white/40">Chuyển khu vực</div>
              {area === "user" ? (
                <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white/75 transition hover:bg-[#242424] hover:text-white">
                  <Shield className="size-[17px] text-white/50" /> Trang quản trị
                </Link>
              ) : (
                <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white/75 transition hover:bg-[#242424] hover:text-white">
                  <LayoutGrid className="size-[17px] text-white/50" /> Không gian của tôi
                </Link>
              )}
            </div>
          )}
        </nav>

        {area === "user" && planInfo && (
          <button
            type="button"
            onClick={() => setPlanOpen(true)}
            className="mb-3 w-full cursor-pointer rounded-2xl border border-[#F0B55C]/30 bg-gradient-to-br from-[#2B2114] to-[#1D1B19] p-3 text-left transition hover:border-[#F0B55C]/70"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-[#F0B55C]">
                <Crown className="size-3.5" /> Gói đang dùng
              </span>
              <span className="rounded-full bg-[#F0B55C]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F4C77E]">
                Nâng cấp
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1.5 truncate text-sm font-bold text-white">
              <span className="truncate">{planInfo.currentName}</span>
              {planInfo.isTrial && (
                <span className="shrink-0 rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[9.5px] font-semibold text-amber-300">
                  Dùng thử
                </span>
              )}
            </div>
            <div className="mt-0.5 text-[11px] text-white/55">
              {planInfo.expiresAt && !planInfo.isExpired
                ? `Còn ${Math.max(1, Math.ceil((planInfo.expiresAt - Date.now()) / 86_400_000))} ngày · ${planInfo.usedCampaigns}/${planInfo.maxCampaigns} chiến dịch`
                : `${planInfo.usedCampaigns}/${planInfo.maxCampaigns} chiến dịch · Bấm để xem chi tiết`}
            </div>
          </button>
        )}

        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#242424] p-2.5">
          <div className="grid size-8 shrink-0 place-items-center rounded-full bg-[#7A4B1C] text-xs font-semibold text-[#F4C77E]">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold text-white">{user.name}</div>
            <div className="truncate text-[11px] text-white/50">{user.email}</div>
          </div>
          <button
            onClick={logout}
            className="cursor-pointer rounded-lg p-1.5 text-white/50 transition hover:bg-white/10 hover:text-white"
            title="Đăng xuất"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-white/10 bg-[#171717]/95 px-4 text-white backdrop-blur-xl lg:hidden">
        <Link href="/"><Logo dark /></Link>
        <div className="flex items-center gap-1.5">
          {area === "user" && planInfo && (
            <button
              type="button"
              onClick={() => setPlanOpen(true)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#F0B55C]/40 bg-[#2B2114] px-2.5 py-1 text-[11px] font-semibold text-[#F4C77E]"
            >
              <Crown className="size-3" /> {planInfo.currentName}
            </button>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            title={dark ? "Giao diện sáng" : "Giao diện tối"}
            className="cursor-pointer rounded-lg p-2 text-white/75 hover:bg-white/10 hover:text-[#F0B55C]"
          >
            {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </button>
          {isAdmin && (
            <Link
              href={area === "user" ? "/admin" : "/dashboard"}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
            >
              {area === "user" ? "Quản trị" : "Của tôi"}
            </Link>
          )}
          <button onClick={logout} className="cursor-pointer rounded-lg p-2 text-white/60 hover:text-white" title="Đăng xuất">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      {area === "admin" && <AdminPwaBar />}

      <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:px-7 lg:pb-8 lg:pt-6">
        {children}
      </main>

      <nav
        className={cx(
          "fixed inset-x-3 bottom-3 z-30 flex overflow-x-auto rounded-2xl border border-line bg-white/92 p-1.5 shadow-lift backdrop-blur-xl lg:hidden",
          nav.length > 5 ? "justify-start gap-0.5" : "justify-around",
        )}
      >
        {nav.map((n) => {
          const I = ICONS[n.icon];
          const isActive = active(n);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex flex-col items-center gap-0.5 whitespace-nowrap rounded-xl px-2 py-1.5 font-medium transition",
                nav.length > 5 ? "min-w-[64px] shrink-0 text-[10px]" : "min-w-0 flex-1 text-[11px]",
                isActive ? "bg-surface-2 text-ink" : "text-ink-3",
              )}
            >
              <I className={cx("size-[17px]", isActive && "text-brand")} /> {n.label}
            </Link>
          );
        })}
      </nav>

      {/* Plan Details & Upgrade Modal */}
      {planOpen && planInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm" onClick={() => setPlanOpen(false)}>
          <div className="max-h-[90dvh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-line bg-white p-6 text-ink shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                  <Crown className="size-3.5" /> Gói hiện tại: {planInfo.currentName}
                </div>
                <h2 className="mt-2 text-xl font-bold">Thông tin gói & Nâng cấp</h2>
                {planInfo.upgrade.note && <p className="mt-1 text-sm text-ink-3">{planInfo.upgrade.note}</p>}
              </div>
              <button type="button" onClick={() => setPlanOpen(false)} className="cursor-pointer rounded-full p-1.5 text-ink-3 hover:bg-black/5 hover:text-ink">
                <X className="size-5" />
              </button>
            </div>

            <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {planInfo.plans.map((p) => {
                const isCur = p.id === planInfo.currentId;
                return (
                  <div
                    key={p.id}
                    className={cx(
                      "flex flex-col justify-between rounded-2xl border p-4 transition",
                      isCur ? "border-brand bg-brand-50/40 ring-1 ring-brand/30" : "border-line bg-canvas/50",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-ink">{p.name}</h3>
                        {isCur && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Đang dùng</span>}
                      </div>
                      <div className="mt-1 text-lg font-extrabold text-brand">{p.price || "Miễn phí"}</div>
                      {p.description && <p className="mt-1 text-xs text-ink-3">{p.description}</p>}
                      <ul className="mt-3 space-y-1.5 border-t border-line-subtle pt-3 text-xs text-ink-2">
                        <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Tối đa {p.maxCampaigns} chiến dịch</li>
                        <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Lưu trữ {p.maxStorageMB} MB</li>
                        {p.invitation && <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Tạo Thiệp mời cá nhân hoá</li>}
                        {p.customDomain && <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Gắn tên miền riêng</li>}
                        {p.whiteLabel && <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Thương hiệu riêng (White-label)</li>}
                        {p.removeBranding && <li className="flex items-center gap-1.5"><Check className="size-3.5 text-ok" /> Ẩn dòng Powered by</li>}
                      </ul>
                    </div>

                    <div className="mt-4">
                      {isCur ? (
                        <div className="flex h-9 items-center justify-center rounded-xl border border-line bg-white text-xs font-semibold text-ink-3">
                          Gói hiện tại của bạn
                        </div>
                      ) : planInfo.upgrade.mode === "auto" ? (
                        <Button size="sm" className="w-full" loading={upgradingId === p.id} onClick={() => void autoUpgrade(p.id)}>
                          <Sparkles className="size-3.5" /> Chọn gói này
                        </Button>
                      ) : (
                        <a
                          href={(() => {
                            const raw = (planInfo.upgrade.contactUrl || "https://zalo.me/").trim();
                            if (!raw || /zalo\.me|m\.me|messenger\.com|t\.me/i.test(raw)) return raw || "https://zalo.me/";
                            try {
                              const u = new URL(raw);
                              u.searchParams.set("app", "frame");
                              u.searchParams.set("plan", p.id);
                              u.searchParams.set("email", user.email);
                              return u.toString();
                            } catch {
                              return raw;
                            }
                          })()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-brand px-3 text-xs font-semibold text-white transition hover:bg-brand-600"
                        >
                          {planInfo.upgrade.buttonLabel || "Liên hệ nâng cấp"} <ExternalLink className="size-3" />
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3 animate-in">
      <div>
        <h1 className="text-xl font-bold tracking-[-0.025em] text-ink sm:text-2xl">{title}</h1>
        {desc && <p className="mt-0.5 text-[13.5px] text-ink-3">{desc}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
