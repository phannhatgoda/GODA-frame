"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Archive, BarChart3, ExternalLink, PenLine, RotateCcw, Trash2 } from "lucide-react";
import { api, Badge, useToast } from "./ui";

export function statusBadge(s: string) {
  if (s === "published") return <Badge tone="ok">● Đang chạy</Badge>;
  if (s === "archived") return <Badge>Đã lưu trữ</Badge>;
  if (s === "deleted") return <Badge tone="bad">Đã xoá (Admin)</Badge>;
  return <Badge tone="warn">Bản nháp</Badge>;
}

export function CampaignCard({
  c,
  views,
  downloads,
  owner,
  adminMode = false,
}: {
  c: {
    id: string;
    slug: string;
    title: string;
    type: string;
    status: string;
    theme: { background: string; primary: string };
    config: { frameUrl: string; width: number; height: number };
  };
  views: number;
  downloads: number;
  owner?: string;
  adminMode?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);

  if (hidden) return null;

  async function setStatus(next: "draft" | "published" | "archived") {
    setBusy(true);
    try {
      await api(`/api/campaigns/${c.id}`, { method: "PATCH", json: { status: next } });
      toast(next === "archived" ? "Đã lưu trữ chiến dịch" : "Đã khôi phục chiến dịch");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(permanent = false) {
    const msg = permanent
      ? `Xoá VĨNH VIỄN "${c.title}" và toàn bộ thống kê? Không thể hoàn tác!`
      : `Xoá chiến dịch "${c.title}" khỏi danh sách của bạn?`;
    if (!confirm(msg)) return;
    setBusy(true);
    try {
      await api(`/api/campaigns/${c.id}${permanent ? "?permanent=1" : ""}`, { method: "DELETE" });
      toast(permanent ? "Đã xoá vĩnh viễn chiến dịch" : "Đã xoá chiến dịch");
      if (!adminMode || permanent) setHidden(true);
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="group overflow-hidden rounded-2xl border border-line bg-white shadow-soft transition hover:border-ink-3/35 hover:shadow-lift">
      <Link href={`/dashboard/c/${c.id}`} className="relative block aspect-[4/3] overflow-hidden border-b border-line-subtle" style={{ background: c.theme.background }}>
        <div className="absolute inset-0 opacity-55" style={{ background: `radial-gradient(circle at 30% 20%, ${c.theme.primary}30, transparent 62%)` }} />
        {c.config.frameUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={c.config.frameUrl} alt="" className="absolute inset-0 m-auto max-h-[80%] max-w-[80%] object-contain drop-shadow-xl transition duration-500 group-hover:scale-[1.03]" />
        )}
        <div className="absolute left-3 top-3 flex gap-1.5">
          <span className="rounded-full bg-white/85 backdrop-blur-md">{statusBadge(c.status)}</span>
          <span className="rounded-full bg-white/85 backdrop-blur-md">
            <Badge tone={c.type === "invitation" ? "blue" : "brand"}>{c.type === "invitation" ? "Thiệp mời" : "Avatar"}</Badge>
          </span>
        </div>
      </Link>
      <div className="p-4">
        <div className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">{c.title}</div>
        <div className="mt-0.5 truncate text-xs text-ink-3">{owner ? `${owner} · ` : ""}/f/{c.slug}</div>
        <div className="mt-3.5 flex items-center justify-between border-t border-line-subtle pt-3">
          <div className="flex gap-4 text-[13px]">
            <span><b className="font-semibold tabular-nums text-ink">{views.toLocaleString("vi-VN")}</b> <span className="text-ink-3">xem</span></span>
            <span><b className="font-semibold tabular-nums text-ink">{downloads.toLocaleString("vi-VN")}</b> <span className="text-ink-3">tạo</span></span>
          </div>
          <div className="flex items-center gap-0.5">
            {c.status !== "deleted" && (
              <>
                <Link href={`/dashboard/c/${c.id}`} className="rounded-lg p-1.5 text-ink-3 transition hover:bg-surface-2 hover:text-ink" title="Chỉnh sửa"><PenLine className="size-4" /></Link>
                <Link href={`/dashboard/c/${c.id}/stats`} className="rounded-lg p-1.5 text-ink-3 transition hover:bg-surface-2 hover:text-ink" title="Thống kê"><BarChart3 className="size-4" /></Link>
                <a href={`/f/${c.slug}`} target="_blank" className="rounded-lg p-1.5 text-ink-3 transition hover:bg-surface-2 hover:text-ink" title="Mở trang"><ExternalLink className="size-4" /></a>
              </>
            )}
            {c.status === "archived" || (adminMode && c.status === "deleted") ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => void setStatus("draft")}
                className="cursor-pointer rounded-lg p-1.5 text-ink-3 transition hover:bg-emerald-50 hover:text-emerald-700 disabled:opacity-40"
                title="Khôi phục về bản nháp"
              >
                <RotateCcw className="size-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void setStatus("archived")}
                className="cursor-pointer rounded-lg p-1.5 text-ink-3 transition hover:bg-surface-2 hover:text-ink disabled:opacity-40"
                title="Lưu trữ"
              >
                <Archive className="size-4" />
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDelete(adminMode && c.status === "deleted")}
              className="cursor-pointer rounded-lg p-1.5 text-ink-3 transition hover:bg-red-50 hover:text-bad disabled:opacity-40"
              title={adminMode && c.status === "deleted" ? "Xoá vĩnh viễn" : "Xoá chiến dịch"}
            >
              <Trash2 className="size-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
