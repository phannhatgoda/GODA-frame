"use client";
import { useMemo, useState } from "react";
import { CampaignCard } from "../CampaignCard";
import { cx } from "../ui";

type Item = {
  id: string;
  slug: string;
  title: string;
  type: string;
  status: string;
  owner: string;
  views: number;
  downloads: number;
  theme: { background: string; primary: string };
  config: { frameUrl: string; width: number; height: number };
};

const TABS = [
  { id: "all", label: "Tất cả" },
  { id: "published", label: "Đang chạy" },
  { id: "draft", label: "Bản nháp" },
  { id: "archived", label: "Lưu trữ" },
  { id: "deleted", label: "Đã xoá (Thùng rác)" },
] as const;

export function AdminCampaignsView({ items }: { items: Item[] }) {
  const [filter, setFilter] = useState<(typeof TABS)[number]["id"]>("all");

  const counts = useMemo(() => {
    const m: Record<string, number> = { all: items.length, published: 0, draft: 0, archived: 0, deleted: 0 };
    for (const it of items) m[it.status] = (m[it.status] || 0) + 1;
    return m;
  }, [items]);

  const visible = useMemo(
    () => (filter === "all" ? items : items.filter((i) => i.status === filter)),
    [items, filter],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setFilter(t.id)}
            className={cx(
              "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition",
              filter === t.id
                ? "border-ink bg-ink text-white"
                : "border-line bg-white text-ink-2 hover:border-ink-3/50 hover:text-ink",
            )}
          >
            <span>{t.label}</span>
            <span className={cx("rounded-full px-1.5 py-0.5 text-[10px] tabular-nums", filter === t.id ? "bg-white/20 text-white" : "bg-canvas text-ink-3")}>
              {counts[t.id] || 0}
            </span>
          </button>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((c) => (
          <CampaignCard key={c.id} c={c} owner={c.owner} views={c.views} downloads={c.downloads} adminMode />
        ))}
      </div>
      {visible.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-white py-14 text-center text-sm text-ink-3">
          Không có chiến dịch nào trong mục này.
        </p>
      )}
    </div>
  );
}
