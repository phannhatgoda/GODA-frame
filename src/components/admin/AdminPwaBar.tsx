"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, BellRing, Check, Download, Smartphone, X } from "lucide-react";
import { cx, useBrand, useToast } from "@/components/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface PendingUserLite {
  id: string;
  name: string;
  email: string;
  org_name: string | null;
  created_at: number;
}

const LAST_SEEN_KEY = "goda_admin_last_pending_id";
const INSTALL_DISMISSED_KEY = "goda_admin_pwa_dismissed";

export function AdminPwaBar() {
  const toast = useToast();
  const brand = useBrand();
  const appName = brand.name || "Frame.GODA";
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [iosTip, setIosTip] = useState(false);
  const [dismissedInstall, setDismissedInstall] = useState(false);

  const [notiSupported, setNotiSupported] = useState(false);
  const [notiPerm, setNotiPerm] = useState<NotificationPermission>("default");
  const [pendingCount, setPendingCount] = useState(0);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  const showOsNotification = useCallback(async (title: string, body: string, url = "/admin/users?tab=pending") => {
    if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") return;
    try {
      const reg = swRegRef.current || (await navigator.serviceWorker?.getRegistration?.());
      if (reg && "showNotification" in reg) {
        await reg.showNotification(title, {
          body,
          icon: "/api/pwa-icon?size=192",
          badge: "/api/pwa-icon?size=192",
          tag: "goda-admin-pending",
          data: { url },
        });
        return;
      }
      const n = new Notification(title, { body, icon: "/api/pwa-icon?size=192" });
      n.onclick = () => {
        window.focus();
        window.location.href = url;
      };
    } catch {}
  }, []);

  // Register Service Worker & detect PWA install state
  useEffect(() => {
    if (typeof window === "undefined") return;

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setInstalled(standalone);

    const ua = navigator.userAgent || "";
    setIsIos(/iphone|ipad|ipod/i.test(ua) && !standalone);

    try {
      if (localStorage.getItem(INSTALL_DISMISSED_KEY) === "1") setDismissedInstall(true);
    } catch {}

    if ("Notification" in window) {
      setNotiSupported(true);
      setNotiPerm(Notification.permission);
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => {
          swRegRef.current = reg;
        })
        .catch(() => {});
    }

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
      toast(`Đã cài ${appName} làm ứng dụng thành công!`);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, [toast, appName]);

  // Poll pending approval count & fire OS notification when a brand-new signup arrives
  useEffect(() => {
    let alive = true;
    async function poll() {
      if (document.visibilityState === "hidden") return;
      try {
        const res = await fetch("/api/admin/notifications", { cache: "no-store" });
        if (!res.ok || !alive) return;
        const data = (await res.json()) as { pendingCount: number; latestPending: PendingUserLite[] };
        if (!alive) return;
        setPendingCount(data.pendingCount || 0);

        const newest = data.latestPending?.[0];
        if (newest) {
          let prevId = "";
          try {
            prevId = localStorage.getItem(LAST_SEEN_KEY) || "";
          } catch {}
          if (prevId && prevId !== newest.id) {
            void showOsNotification(
              `Tài khoản mới chờ duyệt — ${appName}`,
              `${newest.name} (${newest.email}) vừa đăng ký. Bấm để duyệt ngay.`,
              "/admin/users?tab=pending",
            );
          }
          try {
            localStorage.setItem(LAST_SEEN_KEY, newest.id);
          } catch {}
        }
      } catch {}
    }

    void poll();
    const timer = window.setInterval(poll, 30_000);
    const onFocus = () => void poll();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [showOsNotification, appName]);

  async function installApp() {
    if (installEvent) {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
        setInstallEvent(null);
      }
      return;
    }
    if (isIos) {
      setIosTip((v) => !v);
    }
  }

  async function enableNotifications() {
    if (!notiSupported) return;
    try {
      const perm = await Notification.requestPermission();
      setNotiPerm(perm);
      if (perm === "granted") {
        toast("Đã bật thông báo quản trị!");
        void showOsNotification(
          `Thông báo ${appName} đã bật`,
          "Bạn sẽ nhận thông báo ngay khi có tài khoản mới đăng ký chờ duyệt.",
          "/admin/users?tab=pending",
        );
      } else if (perm === "denied") {
        toast("Trình duyệt đang chặn thông báo — hãy bật lại trong cài đặt trang web.", "bad");
      }
    } catch {
      toast("Không thể xin quyền thông báo trên trình duyệt này.", "bad");
    }
  }

  function dismissInstall() {
    setDismissedInstall(true);
    try {
      localStorage.setItem(INSTALL_DISMISSED_KEY, "1");
    } catch {}
  }

  const showInstallBtn = !installed && !dismissedInstall && (Boolean(installEvent) || isIos);

  return (
    <div className="border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 px-4 py-2 text-xs sm:px-6 lg:px-7">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          href="/admin/users?tab=pending"
          className={cx(
            "inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-semibold transition",
            pendingCount > 0
              ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
              : "border-line bg-canvas text-ink-2 hover:bg-white",
          )}
        >
          {pendingCount > 0 ? <BellRing className="size-3.5 animate-pulse text-amber-600" /> : <Bell className="size-3.5 text-ink-3" />}
          <span>{pendingCount > 0 ? `${pendingCount} tài khoản chờ duyệt` : "Không có yêu cầu chờ duyệt"}</span>
        </Link>

        {notiSupported && (
          notiPerm === "granted" ? (
            <button
              type="button"
              onClick={() =>
                void showOsNotification(
                  `Kiểm tra thông báo ${appName}`,
                  pendingCount > 0
                    ? `Hiện có ${pendingCount} tài khoản đang chờ duyệt.`
                    : "Hệ thống thông báo quản trị đang hoạt động bình thường.",
                )
              }
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800 transition hover:bg-emerald-100"
              title="Bấm để gửi thử 1 thông báo"
            >
              <Check className="size-3.5" /> Đã bật thông báo · Thử noti
            </button>
          ) : (
            <button
              type="button"
              onClick={enableNotifications}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-brand/30 bg-brand-50/70 px-2.5 py-1.5 font-semibold text-brand transition hover:bg-brand-50"
            >
              <BellRing className="size-3.5" /> Bật thông báo trình duyệt
            </button>
          )
        )}
      </div>

      {showInstallBtn && (
        <div className="relative flex items-center gap-1.5">
          <button
            type="button"
            onClick={installApp}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-ink px-3 py-1.5 font-semibold text-white transition hover:bg-ink-2"
          >
            {isIos ? <Smartphone className="size-3.5" /> : <Download className="size-3.5" />}
            <span>Cài làm App</span>
          </button>
          <button
            type="button"
            onClick={dismissInstall}
            className="cursor-pointer rounded-lg p-1 text-ink-3 hover:bg-black/5 hover:text-ink"
            title="Ẩn gợi ý cài App"
          >
            <X className="size-3.5" />
          </button>

          {iosTip && (
            <div className="absolute right-0 top-10 z-40 w-64 rounded-xl border border-line bg-white p-3 text-xs leading-relaxed text-ink-2 shadow-lift">
              Trên iPhone/iPad: bấm nút <strong>Chia sẻ (Share)</strong> ở thanh trình duyệt Safari → chọn{" "}
              <strong>Thêm vào MH chính (Add to Home Screen)</strong> để mở như App riêng.
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
}
