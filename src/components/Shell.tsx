"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Bot, Code2, Database, Palette, Globe, LayoutGrid, LogOut, Package, Plus, ScrollText, Shield, UserRound, Users, Layers } from "lucide-react";
import { cx, Logo } from "./ui";

const ICONS = { bot: Bot, database: Database, palette: Palette, package: Package, globe: Globe, code: Code2, grid: LayoutGrid, plus: Plus, user: UserRound, shield: Shield, users: Users, layers: Layers, chart: BarChart3, log: ScrollText };
export type NavItem = { href: string; label: string; icon: keyof typeof ICONS; exact?: boolean };

export function Shell({ nav, user, children, area }: { nav: NavItem[]; user: { name: string; email: string; role: string }; children: React.ReactNode; area: "user" | "admin" }) {
  const path = usePathname();
  const router = useRouter();
  const active = (n: NavItem) => (n.exact ? path === n.href : path === n.href || path.startsWith(n.href + "/"));
  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }
  const isAdmin = user.role !== "user";
  const adminShell = area === "admin";
  return (
    <div className={cx("min-h-dvh lg:pl-64", adminShell ? "bg-[#F7F6F3]" : "bg-canvas")}>
      <aside
        className={cx(
          "fixed inset-y-0 left-0 z-30 hidden w-64 flex-col px-4 py-5 lg:flex",
          adminShell ? "border-r border-white/10 bg-[#171717] text-white" : "border-r border-line bg-white",
        )}
      >
        <div className="flex items-center justify-between px-2">
          <Link href="/"><Logo dark={adminShell} /></Link>
        </div>
        {adminShell && (
          <div className="mx-2 mt-3.5 inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#242424] px-2.5 py-1 text-[11px] font-medium text-[#F0B55C] ring-1 ring-inset ring-white/10">
            <span className="size-1.5 rounded-full bg-[#F0B55C]" />
            Quản trị hệ thống
          </div>
        )}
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
                  adminShell
                    ? isActive
                      ? "bg-[#7A4B1C] font-semibold text-white"
                      : "font-medium text-white/70 hover:bg-[#242424] hover:text-white"
                    : isActive
                      ? "bg-surface-2 font-semibold text-ink ring-1 ring-inset ring-line/80"
                      : "font-medium text-ink-2 hover:bg-canvas hover:text-ink",
                )}
              >
                <I className={cx("size-[17px]", adminShell ? (isActive ? "text-[#F4C77E]" : "text-white/50") : isActive ? "text-brand" : "text-ink-3")} />
                {n.label}
              </Link>
            );
          })}
          {isAdmin && (
            <div className={cx("mt-4 border-t pt-3.5", adminShell ? "border-white/10" : "border-line-subtle")}>
              <div className={cx("px-3 pb-1 text-[11px] font-medium", adminShell ? "text-white/40" : "text-ink-3")}>Chuyển khu vực</div>
              {area === "user" ? (
                <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-ink-2 transition hover:bg-canvas hover:text-ink">
                  <Shield className="size-[17px] text-ink-3" /> Trang quản trị
                </Link>
              ) : (
                <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium text-white/75 transition hover:bg-[#242424] hover:text-white">
                  <LayoutGrid className="size-[17px] text-white/50" /> Không gian của tôi
                </Link>
              )}
            </div>
          )}
        </nav>
        <div
          className={cx(
            "flex items-center gap-3 rounded-2xl border p-2.5",
            adminShell ? "border-white/10 bg-[#242424]" : "border-line bg-canvas/80",
          )}
        >
          <div
            className={cx(
              "grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold",
              adminShell ? "bg-[#7A4B1C] text-[#F4C77E]" : "bg-brand-50 text-brand ring-1 ring-inset ring-brand/20",
            )}
          >
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className={cx("truncate text-xs font-semibold", adminShell ? "text-white" : "text-ink")}>{user.name}</div>
            <div className={cx("truncate text-[11px]", adminShell ? "text-white/50" : "text-ink-3")}>{user.email}</div>
          </div>
          <button
            onClick={logout}
            className={cx("cursor-pointer rounded-lg p-1.5 transition", adminShell ? "text-white/50 hover:bg-white/10 hover:text-white" : "text-ink-3 hover:bg-white hover:text-ink")}
            title="Đăng xuất"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      <header
        className={cx(
          "sticky top-0 z-30 flex h-14 items-center justify-between border-b px-4 backdrop-blur-xl lg:hidden",
          adminShell ? "border-white/10 bg-[#171717]/95 text-white" : "border-line bg-canvas/85",
        )}
      >
        <Link href="/"><Logo dark={adminShell} /></Link>
        <div className="flex items-center gap-1">
          {isAdmin && (
            <Link
              href={area === "user" ? "/admin" : "/dashboard"}
              className={cx("rounded-lg px-2.5 py-1.5 text-xs font-medium", adminShell ? "text-white/80 hover:bg-white/10" : "text-ink-2 hover:bg-ink/[0.045]")}
            >
              {area === "user" ? "Quản trị" : "Của tôi"}
            </Link>
          )}
          <button onClick={logout} className={cx("cursor-pointer rounded-lg p-2", adminShell ? "text-white/60 hover:text-white" : "text-ink-3 hover:text-ink")} title="Đăng xuất">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      <main
        className={cx(
          "mx-auto px-4 pb-24 pt-5 sm:px-6",
          adminShell ? "max-w-[1440px] lg:px-7 lg:pb-8 lg:pt-6" : "max-w-6xl lg:px-10 lg:pb-14 lg:pt-10",
        )}
      >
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
