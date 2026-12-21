"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Download,
  Eye,
  Flame,
  Loader2,
  Search,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import type { CommunityFeed, CommunityItem, CommunitySort } from "@/lib/community";
import { DEFAULT_STARTER_TEMPLATES, type CommunityStarter } from "@/lib/communityStarters";
import { COMMUNITY_CATEGORIES } from "@/lib/types";
import { cx } from "../ui";

const CAT_LABEL: Record<string, string> = Object.fromEntries(
  COMMUNITY_CATEGORIES.map((c) => [c.id, c.label]),
);

const SORT_TABS: { id: CommunitySort; label: string; sub: string; icon: typeof Flame }[] = [
  { id: "trending", label: "Đang Trend", sub: "48 giờ qua", icon: Flame },
  { id: "week", label: "Top Tuần", sub: "7 ngày qua", icon: Trophy },
  { id: "month", label: "Top Tháng", sub: "30 ngày qua", icon: Calendar },
];

function fmt(n: number) {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-amber-400 to-yellow-500 px-2.5 py-0.5 text-[11px] font-bold text-amber-950 shadow-sm">
        🥇 #1
      </span>
    );
  }
  if (rank === 2) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-slate-200 to-slate-300 px-2.5 py-0.5 text-[11px] font-bold text-slate-800 shadow-sm">
        🥈 #2
      </span>
    );
  }
  if (rank === 3) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-orange-300 to-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-orange-950 shadow-sm">
        🥉 #3
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-ink/80 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
      #{rank}
    </span>
  );
}

export function CommunitySection({
  badge = "Cộng đồng sáng tạo",
  title = "Khung & thiệp đang gây sốt cộng đồng",
  subtitle = "Khám phá, chọn ngay những thiết kế đẹp nhất do cộng đồng chia sẻ — xếp hạng minh bạch theo lượt tạo thật.",
  defaultSort = "trending",
  limit = 6,
  initialFeed,
  starters = DEFAULT_STARTER_TEMPLATES,
  fullPage = false,
  editable = false,
}: {
  badge?: string;
  title?: string;
  subtitle?: string;
  defaultSort?: CommunitySort;
  limit?: number;
  initialFeed?: CommunityFeed;
  starters?: CommunityStarter[];
  fullPage?: boolean;
  editable?: boolean;
}) {
  const [sort, setSort] = useState<CommunitySort>(initialFeed?.sort || defaultSort);
  const [type, setType] = useState<"all" | "avatar" | "invitation">("all");
  const [category, setCategory] = useState<string>("all");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<CommunityItem[]>(initialFeed?.items || []);
  const [summary, setSummary] = useState(
    initialFeed?.summary || { totalCampaigns: 0, totalDownloads: 0, weekDownloads: 0, totalCreators: 0 },
  );
  const [loading, setLoading] = useState(!initialFeed);
  const [hasFetched, setHasFetched] = useState(Boolean(initialFeed));

  useEffect(() => {
    if (hasFetched && sort === (initialFeed?.sort || defaultSort) && type === "all" && category === "all" && !q) {
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const sp = new URLSearchParams({
          sort,
          type,
          category,
          limit: String(limit),
        });
        if (q.trim()) sp.set("q", q.trim());
        const r = await fetch(`/api/community?${sp.toString()}`, { signal: ctrl.signal });
        if (!r.ok) return;
        const data = (await r.json()) as CommunityFeed;
        setItems(data.items || []);
        if (data.summary) setSummary(data.summary);
        setHasFetched(true);
      } catch {
        // ignore abort
      } finally {
        setLoading(false);
      }
    }, q ? 250 : 0);

    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [sort, type, category, q, limit, hasFetched, initialFeed?.sort, defaultSort]);

  const periodLabel = sort === "trending" ? "48h" : sort === "week" ? "tuần" : "tháng";

  return (
    <div id="community" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-6 lg:py-20">
      {/* Header */}
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          {badge && (
            <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand ring-1 ring-inset ring-brand/20">
              <Flame className="size-3.5" /> {badge}
            </div>
          )}
          <h2 className="mt-3 text-2xl font-bold tracking-[-0.025em] text-ink sm:text-4xl">{title}</h2>
          {subtitle && <p className="mt-2.5 text-[15.5px] leading-relaxed text-ink-2">{subtitle}</p>}
        </div>

        {/* Public community stats strip */}
        {summary.totalCampaigns > 0 && (
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
            <div className="rounded-2xl border border-line bg-white px-3.5 py-2.5 text-center shadow-soft">
              <div className="text-lg font-bold text-ink">{fmt(summary.totalCampaigns)}</div>
              <div className="text-[11px] text-ink-3">Mẫu công khai</div>
            </div>
            <div className="rounded-2xl border border-line bg-white px-3.5 py-2.5 text-center shadow-soft">
              <div className="text-lg font-bold text-brand">{fmt(summary.weekDownloads)}</div>
              <div className="text-[11px] text-ink-3">Lượt tạo tuần</div>
            </div>
            <div className="rounded-2xl border border-line bg-white px-3.5 py-2.5 text-center shadow-soft">
              <div className="text-lg font-bold text-ink">{fmt(summary.totalCreators)}</div>
              <div className="text-[11px] text-ink-3">Nhà sáng tạo</div>
            </div>
          </div>
        )}
      </div>

      {/* Ranking Tabs + Filters */}
      <div className="mt-7 flex flex-col gap-3 rounded-2xl border border-line bg-white p-3.5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Sort Tabs: Trending / Week / Month */}
          <div className="inline-flex flex-wrap gap-1 rounded-xl bg-surface-2 p-1 ring-1 ring-inset ring-line/70">
            {SORT_TABS.map((t) => {
              const Icon = t.icon;
              const active = sort === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setHasFetched(false);
                    setSort(t.id);
                  }}
                  className={cx(
                    "inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition",
                    active ? "bg-white text-ink shadow-sm" : "text-ink-3 hover:text-ink",
                  )}
                >
                  <Icon className={cx("size-3.5", active ? "text-brand" : "text-ink-3")} />
                  <span>{t.label}</span>
                  <span className="hidden text-[10.5px] font-normal text-ink-3 sm:inline">({t.sub})</span>
                </button>
              );
            })}
          </div>

          {/* Type filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "all", label: "Tất cả" },
                { id: "avatar", label: "Frame Avatar" },
                { id: "invitation", label: "Thiệp mời" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setHasFetched(false);
                  setType(opt.id);
                }}
                className={cx(
                  "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition",
                  type === opt.id
                    ? "border-ink bg-ink text-white"
                    : "border-line bg-canvas text-ink-2 hover:text-ink",
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category pills + Search (full page) */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line/70 pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setHasFetched(false);
                setCategory("all");
              }}
              className={cx(
                "cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition",
                category === "all" ? "bg-brand-50 text-brand ring-1 ring-brand/25" : "text-ink-3 hover:bg-surface-2 hover:text-ink",
              )}
            >
              Mọi chủ đề
            </button>
            {COMMUNITY_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setHasFetched(false);
                  setCategory(cat.id);
                }}
                className={cx(
                  "cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition",
                  category === cat.id ? "bg-brand-50 text-brand ring-1 ring-brand/25" : "text-ink-3 hover:bg-surface-2 hover:text-ink",
                )}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {fullPage && (
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" />
              <input
                value={q}
                onChange={(e) => {
                  setHasFetched(false);
                  setQ(e.target.value);
                }}
                placeholder="Tìm tên chiến dịch, tác giả, #tag..."
                className="h-9 w-full rounded-xl border border-line bg-canvas pl-8 pr-3 text-xs text-ink outline-none focus:border-brand focus:bg-white"
              />
            </div>
          )}
        </div>
      </div>

      {/* Content Grid */}
      <div className="relative mt-6">
        {loading && (
          <div className="mb-3 flex items-center gap-2 text-xs text-ink-3">
            <Loader2 className="size-3.5 animate-spin text-brand" /> Đang cập nhật bảng xếp hạng…
          </div>
        )}

        {items.length === 0 && !loading ? (
          <div className="rounded-3xl border border-dashed border-line bg-white p-10 text-center shadow-soft">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand">
              <Sparkles className="size-6" />
            </div>
            <h3 className="mt-3 text-lg font-semibold text-ink">
              {q || category !== "all" || type !== "all"
                ? "Chưa có mẫu nào khớp bộ lọc này"
                : "Hãy là người đầu tiên chia sẻ thiết kế lên Cộng đồng!"}
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-3">
              Bật tuỳ chọn <b>Chia sẻ lên Cộng đồng</b> trong tab Chia sẻ của bất kỳ chiến dịch nào để mọi người cùng tạo ảnh và đua top bảng xếp hạng.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Link
                href={editable ? "#" : "/dashboard/new"}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-600"
              >
                Tạo & chia sẻ ngay <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <div
                key={item.id}
                className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition hover:-translate-y-0.5 hover:border-ink-3/35 hover:shadow-lift"
              >
                {/* Frame Preview */}
                <a
                  href={editable ? undefined : `/f/${item.slug}?src=community`}
                  className="relative block aspect-square overflow-hidden bg-surface-2 p-4"
                >
                  <div className="checker relative flex size-full items-center justify-center overflow-hidden rounded-xl border border-line/60 bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.frameUrl}
                      alt={item.title}
                      loading="lazy"
                      className="max-h-full max-w-full object-contain transition duration-500 group-hover:scale-[1.04]"
                    />
                  </div>

                  {/* Top-left rank & hot pill */}
                  <div className="absolute left-3 top-3 flex items-center gap-1.5">
                    <RankBadge rank={item.rank} />
                    {item.isHot && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-2 py-0.5 text-[10.5px] font-bold text-white shadow-sm">
                        <Flame className="size-3" /> HOT
                      </span>
                    )}
                  </div>

                  {/* Top-right type pill */}
                  <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10.5px] font-semibold text-ink shadow-sm backdrop-blur-sm">
                    {item.type === "invitation" ? "Thiệp mời" : "Frame Avatar"}
                  </span>
                </a>

                {/* Card Body */}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-ink-3">
                    <span className="truncate font-medium text-brand">{CAT_LABEL[item.category] || "Cộng đồng"}</span>
                    <span className="inline-flex shrink-0 items-center gap-1 truncate">
                      <Users className="size-3" /> {item.creatorName}
                    </span>
                  </div>

                  <a
                    href={editable ? undefined : `/f/${item.slug}?src=community`}
                    className="mt-1 line-clamp-1 text-[15.5px] font-semibold text-ink transition group-hover:text-brand"
                  >
                    {item.title}
                  </a>

                  {item.hashtag && (
                    <div className="mt-0.5 truncate text-xs text-ink-3">{item.hashtag}</div>
                  )}

                  {/* Public Stats Bar */}
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-canvas px-3 py-2 text-xs text-ink-2">
                    <span className="inline-flex items-center gap-1 font-semibold text-ink" title={`Lượt tạo ảnh (${periodLabel})`}>
                      <Download className="size-3.5 text-brand" />
                      {fmt(item.periodDownloads || item.totalDownloads)}
                      <span className="font-normal text-ink-3">lượt tạo</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-ink-3" title="Lượt xem">
                      <Eye className="size-3.5" />
                      {fmt(item.periodViews || item.totalViews)}
                    </span>
                    {item.totalDownloads > item.periodDownloads && (
                      <span className="ml-auto text-[11px] text-ink-3">Tổng {fmt(item.totalDownloads)}</span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="mt-3.5 flex items-center gap-2 pt-1">
                    <a
                      href={editable ? undefined : `/f/${item.slug}?src=community`}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-ink px-3.5 text-xs font-semibold text-white transition hover:bg-brand"
                    >
                      Tạo ảnh ngay <ArrowRight className="size-3.5" />
                    </a>
                    {item.publicStats && (
                      <a
                        href={editable ? undefined : `/r/${item.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Xem báo cáo lan toả công khai"
                        className="inline-flex h-9 items-center justify-center gap-1 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink-2 transition hover:border-brand/50 hover:text-brand"
                      >
                        <BarChart3 className="size-3.5" />
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Curated Real Graphic-Design Starters (Admin-managed in /admin/templates) */}
      {(() => {
        const filteredStarters = (starters || []).filter((st) => {
          if (st.visible === false) return false;
          if (type !== "all" && st.type !== type) return false;
          if (category !== "all" && st.category !== category) return false;
          if (q.trim()) {
            const needle = q.trim().toLowerCase();
            return (
              st.title.toLowerCase().includes(needle) ||
              st.badge.toLowerCase().includes(needle) ||
              st.hashtag.toLowerCase().includes(needle)
            );
          }
          return true;
        });
        const shownStarters = fullPage ? filteredStarters : filteredStarters.slice(0, 6);
        if (shownStarters.length === 0) return null;
        return (
          <div className="mt-12">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-brand">Kho mẫu đồ hoạ · 1 chạm dùng ngay</div>
                <h3 className="mt-1 text-xl font-bold tracking-[-0.02em] text-ink">
                  {fullPage ? `Kho mẫu thiết kế sẵn (${filteredStarters.length})` : "Mẫu thiết kế nổi bật theo sự kiện"}
                </h3>
              </div>
              {!fullPage && (
                <Link href={editable ? "#" : "/community"} className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline">
                  Xem toàn bộ kho mẫu <ArrowRight className="size-3.5" />
                </Link>
              )}
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {shownStarters.map((st) => (
                <Link
                  key={st.id}
                  href={editable ? "#" : `/dashboard/new?starter=${st.id}`}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-lift"
                >
                  <div className="checker relative aspect-square overflow-hidden bg-surface-2 p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={st.frameUrl} alt={st.title} loading="lazy" className="size-full rounded-xl object-contain transition duration-500 group-hover:scale-[1.04]" />
                    <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[10.5px] font-semibold text-brand shadow-sm backdrop-blur-sm">
                      {st.badge}
                    </span>
                    <span className="absolute right-3 top-3 rounded-full bg-ink/75 px-2.5 py-0.5 text-[10.5px] font-semibold text-white backdrop-blur-sm">
                      {st.type === "invitation" ? "Thiệp mời" : "Frame Avatar"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-ink group-hover:text-brand">{st.title}</div>
                      <div className="mt-0.5 text-xs text-ink-3">Dùng ngay mẫu này →</div>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        );
      })()}

      {/* Footer CTA on Homepage */}
      {!fullPage && (
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={editable ? "#" : "/community"}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-line bg-white px-5 text-sm font-semibold text-ink shadow-soft transition hover:border-brand/50 hover:text-brand"
          >
            Khám phá toàn bộ Cộng đồng & Bảng xếp hạng <ArrowRight className="size-4" />
          </Link>
          <Link
            href={editable ? "#" : "/dashboard/new"}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            <Sparkles className="size-4" /> Chia sẻ thiết kế của bạn
          </Link>
        </div>
      )}
    </div>
  );
}
