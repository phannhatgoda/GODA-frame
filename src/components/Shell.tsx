"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Bot, Code2, Database, Palette, Globe, LayoutGrid, LogOut, Moon, Package, Plus, ScrollText, Shield, Sun, UserRound, Users, Layers } from "lucide-react";
import { cx, Logo } from "./ui";

const ICONS = { bot: Bot, database: Database, palette: Palette, package: Package, globe: Globe, code: Code2, grid: LayoutGrid, plus: Plus, user: UserRound, shield: Shield, users: Users, layers: Layers, chart: BarChart3, log: ScrollText };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export function Shell({ nav, user, children, area }: { nav: NavItem[]; user: { name: string; email: string; role: string }; children: React.ReactNode; area: "user" | "admin" }) {
  const path = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(false);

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

      <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-5 sm:px-6 lg:px-7 lg:pb-8 lg:pt-6">
        {children}
      </main>

      <nav className="fixed inset-x-3 bottom-3 z-30 flex justify-around overflow-x-auto rounded-2xl border border-line bg-white/92 p-1.5 shadow-lift backdrop-blur-xl lg:hidden">
        {nav.map((n) => {
          const I = ICONS[n.icon];
          const isActive = active(n);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex min-w-0 flex-1 flex-col items-center gap-0.5 whitespace-nowrap rounded-xl px-1 py-1.5 font-medium transition",
                nav.length > 5 ? "text-[9px]" : "text-[11px]",
                isActive ? "bg-surface-2 text-ink" : "text-ink-3",
              )}
            >
              <I className={cx("size-[17px]", isActive && "text-brand")} /> {n.label}
            </Link>
          );
        })}
      </nav>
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
