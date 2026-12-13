"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BarChart3, Bot, Code2, Palette, Globe, LayoutGrid, LogOut, Package, Plus, ScrollText, Shield, UserRound, Users, Layers } from "lucide-react";
import { cx, Logo } from "./ui";

const ICONS = { bot: Bot, palette: Palette, package: Package, globe: Globe, code: Code2, grid: LayoutGrid, plus: Plus, user: UserRound, shield: Shield, users: Users, layers: Layers, chart: BarChart3, log: ScrollText };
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
  return (
    <div className="min-h-dvh bg-canvas lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-white px-4 py-5 lg:flex">
        <div className="flex items-center justify-between px-2">
          <Link href="/"><Logo /></Link>
        </div>
        {area === "admin" && (
          <div className="mx-2 mt-4 inline-flex w-fit items-center gap-1.5 rounded-lg bg-ink px-2.5 py-1 text-[11px] font-medium text-white">
            <span className="size-1.5 rounded-full bg-brand" />
            Quản trị hệ thống
          </div>
        )}
        <nav className="mt-6 flex-1 space-y-0.5">
          {nav.map((n) => {
            const I = ICONS[n.icon];
            const isActive = active(n);
            return (
              <Link
                key={n.href}
                href={n.href}
                className={cx(
                  "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition",
                  isActive
                    ? "bg-surface-2 font-semibold text-ink ring-1 ring-inset ring-line/80"
                    : "font-medium text-ink-2 hover:bg-canvas hover:text-ink",
                )}
              >
                <I className={cx("size-[17px]", isActive ? "text-brand" : "text-ink-3")} />
                {n.label}
              </Link>
            );
          })}
          {isAdmin && (
            <div className="mt-5 border-t border-line-subtle pt-4">
              <div className="px-3 pb-1.5 text-xs font-medium text-ink-3">Chuyển khu vực</div>
              {area === "user" ? (
                <Link href="/admin" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-2 transition hover:bg-canvas hover:text-ink">
                  <Shield className="size-[17px] text-ink-3" /> Trang quản trị
                </Link>
              ) : (
                <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-2 transition hover:bg-canvas hover:text-ink">
                  <LayoutGrid className="size-[17px] text-ink-3" /> Không gian của tôi
                </Link>
              )}
            </div>
          )}
        </nav>
        <div className="flex items-center gap-3 rounded-2xl border border-line bg-canvas/80 p-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-50 text-sm font-semibold text-brand ring-1 ring-inset ring-brand/20">
            {user.name.slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold text-ink">{user.name}</div>
            <div className="truncate text-xs text-ink-3">{user.email}</div>
          </div>
          <button onClick={logout} className="cursor-pointer rounded-lg p-1.5 text-ink-3 transition hover:bg-white hover:text-ink" title="Đăng xuất">
            <LogOut className="size-4" />
          </button>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/85 px-4 backdrop-blur-xl lg:hidden">
        <Link href="/"><Logo /></Link>
        <div className="flex items-center gap-1">
          {isAdmin && (
            <Link href={area === "user" ? "/admin" : "/dashboard"} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-ink/[0.045]">
              {area === "user" ? "Quản trị" : "Của tôi"}
            </Link>
          )}
          <button onClick={logout} className="cursor-pointer rounded-lg p-2 text-ink-3 hover:text-ink" title="Đăng xuất">
            <LogOut className="size-4" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-14 lg:pt-10">{children}</main>

      <nav className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-2xl border border-line bg-white/92 p-1.5 shadow-lift backdrop-blur-xl lg:hidden">
        {nav.map((n) => {
          const I = ICONS[n.icon];
          const isActive = active(n);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex min-w-0 flex-1 flex-col items-center gap-0.5 whitespace-nowrap rounded-xl py-1.5 font-medium transition",
                nav.length > 5 ? "text-[9.5px]" : "text-[11px]",
                isActive ? "bg-surface-2 text-ink" : "text-ink-3",
              )}
            >
              <I className={cx("size-[18px]", isActive && "text-brand")} /> {n.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

export function PageHeader({ title, desc, actions }: { title: string; desc?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4 animate-in">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.025em] text-ink sm:text-[28px]">{title}</h1>
        {desc && <p className="mt-1 text-sm text-ink-3">{desc}</p>}
      </div>
      {actions && <div className="flex gap-2">{actions}</div>}
    </div>
  );
}
