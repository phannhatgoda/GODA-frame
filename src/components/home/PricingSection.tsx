"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Copy, Crown, ExternalLink, MessageCircle, Minus, QrCode, Sparkles, X } from "lucide-react";
import { cx } from "@/components/ui";
import { FEATURE_META, type FeatureKey, type PlanDef } from "@/lib/features";
import type { UpgradeSettings } from "@/lib/siteTypes";

export interface PricingSectionConfig {
  badge: string;
  title: string;
  subtitle: string;
  showPrices: boolean;
  showComparison: boolean;
  actionMode: "zalo" | "external" | "sepay" | "hybrid";
  zaloPhone: string;
  zaloButtonText: string;
  externalUrl?: string;
  externalButtonText?: string;
  sepayBank: string;
  sepayAccount: string;
  sepayAccountName: string;
  sepayPrefix: string;
  sepayButtonText: string;
  highlightedPlanId: string;
}

const COMPARE_KEYS: FeatureKey[] = [
  "maxCampaigns",
  "maxStorageMB",
  "maxDomains",
  "invitation",
  "aiFace",
  "aiBackground",
  "aiCaption",
  "premiumTemplates",
  "customDomain",
  "embed",
  "batchAutomation",
  "exportCsv",
  "whiteLabel",
  "removeBranding",
  "api",
];

/** Extracts numeric VND amount from a price string like "299.000đ/tháng" -> 299000. */
function parsePriceVnd(price: string): number {
  const digits = (price || "").replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function zaloUrl(phone: string): string {
  const clean = (phone || "").replace(/[^\d]/g, "");
  return clean ? `https://zalo.me/${clean}` : "https://zalo.me/";
}

function normalizeUrl(raw: string): string {
  const s = (raw || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s) || s.startsWith("/")) return s;
  return `https://${s}`;
}

function buildExternalHref(raw: string, planId: string, userId?: string): string {
  const norm = normalizeUrl(raw);
  if (!norm) return "#pricing";
  if (/zalo\.me|m\.me|messenger\.com|t\.me/i.test(norm)) return norm;
  try {
    const u = new URL(norm);
    u.searchParams.set("app", "frame");
    u.searchParams.set("plan", planId);
    if (userId) u.searchParams.set("uid", userId);
    return u.toString();
  } catch {
    return norm;
  }
}

export function PricingSection({
  cfg,
  plans,
  upgrade,
  loggedIn,
  userId,
  signupOpen = true,
  editable = false,
}: {
  cfg: PricingSectionConfig;
  plans: PlanDef[];
  upgrade?: UpgradeSettings;
  loggedIn: boolean;
  userId?: string;
  signupOpen?: boolean;
  editable?: boolean;
}) {
  const [checkoutPlan, setCheckoutPlan] = useState<PlanDef | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!plans.length) return null;

  const hasSepay = Boolean(cfg.sepayBank.trim() && cfg.sepayAccount.trim());
  const zaloHref = cfg.zaloPhone?.trim() ? zaloUrl(cfg.zaloPhone) : normalizeUrl(upgrade?.contactUrl || "") || zaloUrl("");
  const defaultZaloLabel = "Liên hệ qua Zalo";
  const customZaloLabel = cfg.zaloButtonText?.trim() && cfg.zaloButtonText.trim() !== defaultZaloLabel ? cfg.zaloButtonText.trim() : "";
  const contactLabel = customZaloLabel || upgrade?.buttonLabel?.trim() || defaultZaloLabel;
  const externalRawUrl = cfg.externalUrl?.trim() || upgrade?.contactUrl?.trim() || "";
  const externalLabel = cfg.externalButtonText?.trim() || upgrade?.buttonLabel?.trim() || "Mua gói tại GODA";
  const isExternalContact = !cfg.zaloPhone?.trim() && Boolean(upgrade?.contactUrl?.trim()) && !/zalo\.me/i.test(upgrade?.contactUrl || "");

  function copy(key: string, val: string) {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((k) => (k === key ? null : k)), 1800);
  }

  return (
    <div id="pricing" className="scroll-mt-20 border-t border-line bg-white py-20 lg:py-24">
      <div className="mx-auto max-w-6xl px-5 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          {cfg.badge && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-canvas px-3 py-1 text-xs font-semibold text-brand">
              <Sparkles className="size-3.5" /> {cfg.badge}
            </span>
          )}
          {cfg.title && (
            <h2 className="mt-3 text-2xl font-bold leading-[1.15] tracking-[-0.028em] text-ink sm:text-[36px]">
              {cfg.title}
            </h2>
          )}
          {cfg.subtitle && <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">{cfg.subtitle}</p>}
        </div>

        {/* Plan cards */}
        <div
          className={cx(
            "mt-12 grid gap-5",
            plans.length === 2 ? "mx-auto max-w-4xl md:grid-cols-2" : plans.length >= 4 ? "md:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3",
          )}
        >
          {plans.map((p) => {
            const highlighted = p.id === cfg.highlightedPlanId;
            const amount = parsePriceVnd(p.price);
            const isFree = p.id === "free" || (/^(0|miễn phí|free)/i.test((p.price || "").trim()) && amount === 0);
            const canSepay =
              !isFree &&
              cfg.showPrices &&
              amount > 0 &&
              (cfg.actionMode === "sepay" || (cfg.actionMode === "hybrid" && hasSepay));

            const topBullets = [
              `Tối đa ${p.features.maxCampaigns.toLocaleString("vi-VN")} chiến dịch`,
              `Lưu trữ ${p.features.maxStorageMB.toLocaleString("vi-VN")} MB`,
              p.features.invitation ? "Tạo Frame Avatar & Thiệp mời" : "Tạo Frame Avatar",
              p.features.aiBackground ? "AI căn mặt, tách nền & caption" : p.features.aiFace ? "AI căn khuôn mặt tự động" : null,
              p.features.batchAutomation ? "Tự động tạo & gửi thiệp từ Sheet/Form" : null,
              p.features.customDomain ? `Gắn ${p.features.maxDomains} tên miền riêng` : null,
              p.features.whiteLabel ? "Thương hiệu riêng (White-label)" : null,
            ].filter(Boolean) as string[];

            return (
              <div
                key={p.id}
                className={cx(
                  "relative flex flex-col justify-between rounded-[24px] border p-6 transition sm:p-7",
                  highlighted
                    ? "border-brand bg-brand-50/35 shadow-lift ring-1 ring-brand/25"
                    : "border-line bg-canvas/45 hover:border-ink-3/40 hover:bg-white",
                )}
              >
                {highlighted && (
                  <span className="absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full bg-brand px-3 py-0.5 text-[11px] font-semibold text-white shadow-sm">
                    <Crown className="size-3" /> Phổ biến nhất
                  </span>
                )}

                <div>
                  <div className="text-lg font-bold text-ink">{p.name}</div>
                  {p.description && <p className="mt-1 text-xs leading-relaxed text-ink-3">{p.description}</p>}

                  <div className="mt-5 flex items-baseline gap-1 border-b border-line-subtle pb-5">
                    {isFree ? (
                      <span className="text-3xl font-extrabold tracking-tight text-ink">Miễn phí</span>
                    ) : cfg.showPrices && p.price ? (
                      <span className="text-3xl font-extrabold tracking-tight text-ink">{p.price}</span>
                    ) : (
                      <span className="text-2xl font-bold tracking-tight text-ink">Liên hệ</span>
                    )}
                  </div>

                  <ul className="mt-5 space-y-2.5 text-[13.5px] text-ink-2">
                    {topBullets.map((b) => (
                      <li key={b} className="flex items-start gap-2">
                        <span className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-brand-50 text-brand">
                          <Check className="size-3" />
                        </span>
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7">
                  {isFree ? (
                    <Link
                      href={editable ? "#pricing" : loggedIn ? "/dashboard" : signupOpen ? "/register" : "/login"}
                      className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink transition hover:border-ink-3/50 hover:bg-surface-2"
                    >
                      {loggedIn ? "Vào Dashboard" : "Bắt đầu miễn phí"} <ArrowRight className="size-4" />
                    </Link>
                  ) : cfg.actionMode === "external" ? (
                    <a
                      href={editable ? undefined : buildExternalHref(externalRawUrl, p.id, userId)}
                      target={editable ? undefined : "_blank"}
                      rel={editable ? undefined : "noopener noreferrer"}
                      className={cx(
                        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[.985]",
                        highlighted ? "bg-brand text-white hover:bg-brand-600" : "bg-ink text-white hover:bg-ink-2",
                      )}
                    >
                      {externalLabel} <ExternalLink className="size-4" />
                    </a>
                  ) : canSepay ? (
                    <button
                      type="button"
                      onClick={() => !editable && setCheckoutPlan(p)}
                      className={cx(
                        "inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[.985]",
                        highlighted ? "bg-brand text-white hover:bg-brand-600" : "bg-ink text-white hover:bg-ink-2",
                      )}
                    >
                      <QrCode className="size-4" /> {cfg.sepayButtonText || "Thanh toán QR (SePay)"}
                    </button>
                  ) : (
                    <a
                      href={
                        editable
                          ? undefined
                          : cfg.zaloPhone?.trim()
                            ? zaloUrl(cfg.zaloPhone)
                            : upgrade?.contactUrl?.trim()
                              ? buildExternalHref(upgrade.contactUrl, p.id, userId)
                              : zaloUrl("")
                      }
                      target={editable ? undefined : "_blank"}
                      rel={editable ? undefined : "noopener noreferrer"}
                      className={cx(
                        "inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition active:scale-[.985]",
                        highlighted ? "bg-brand text-white hover:bg-brand-600" : "bg-ink text-white hover:bg-ink-2",
                      )}
                    >
                      {isExternalContact ? (
                        <>
                          {contactLabel} <ExternalLink className="size-4" />
                        </>
                      ) : (
                        <>
                          <MessageCircle className="size-4" /> {contactLabel}
                        </>
                      )}
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Full Feature Comparison Table */}
        {cfg.showComparison && (
          <div className="mt-14 overflow-hidden rounded-[22px] border border-line bg-white shadow-soft">
            <div className="border-b border-line bg-canvas/70 px-5 py-3.5 text-sm font-semibold text-ink">
              So sánh chi tiết tính năng giữa các gói
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs text-ink-3">
                    <th className="px-5 py-3 font-medium">Tính năng</th>
                    {plans.map((p) => (
                      <th key={p.id} className={cx("px-4 py-3 text-center font-semibold", p.id === cfg.highlightedPlanId ? "text-brand" : "text-ink")}>
                        {p.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-subtle">
                  {COMPARE_KEYS.map((key) => {
                    const meta = FEATURE_META[key];
                    return (
                      <tr key={key} className="hover:bg-canvas/50">
                        <td className="px-5 py-3">
                          <div className="font-medium text-ink">{meta.label}</div>
                          <div className="text-[11px] text-ink-3">{meta.hint}</div>
                        </td>
                        {plans.map((p) => {
                          const val = p.features[key];
                          return (
                            <td key={p.id} className="px-4 py-3 text-center">
                              {typeof val === "boolean" ? (
                                val ? (
                                  <span className="mx-auto grid size-6 place-items-center rounded-full bg-emerald-50 text-emerald-700">
                                    <Check className="size-3.5" />
                                  </span>
                                ) : (
                                  <Minus className="mx-auto size-4 text-ink-3/45" />
                                )
                              ) : (
                                <span className="font-semibold tabular-nums text-ink">{Number(val).toLocaleString("vi-VN")}</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* SePay VietQR Auto-Checkout Modal */}
      {checkoutPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm" onClick={() => setCheckoutPlan(null)}>
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 shadow-lift" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand">
                  <QrCode className="size-3.5" /> Thanh toán tự động SePay
                </div>
                <h3 className="mt-1.5 text-lg font-bold text-ink">Nâng cấp gói {checkoutPlan.name}</h3>
              </div>
              <button type="button" onClick={() => setCheckoutPlan(null)} className="cursor-pointer rounded-full p-1 text-ink-3 hover:bg-black/5">
                <X className="size-5" />
              </button>
            </div>

            {!loggedIn ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-ink-2">
                  Vui lòng đăng nhập tài khoản trước để hệ thống tạo mã chuyển khoản riêng và tự động nâng cấp ngay sau khi bạn quét QR.
                </p>
                <div className="flex gap-2">
                  <Link href="/login?next=/#pricing" className="inline-flex h-11 flex-1 items-center justify-center rounded-xl bg-ink text-sm font-semibold text-white">
                    Đăng nhập ngay
                  </Link>
                  {signupOpen && (
                    <Link href="/register?next=/#pricing" className="inline-flex h-11 flex-1 items-center justify-center rounded-xl border border-line bg-canvas text-sm font-semibold text-ink">
                      Tạo tài khoản
                    </Link>
                  )}
                </div>
              </div>
            ) : !hasSepay ? (
              <div className="mt-4 space-y-4">
                <p className="text-sm text-ink-2">
                  Cổng thanh toán QR tự động SePay đang được cấu hình. Bạn có thể liên hệ nhanh qua Zalo để được kích hoạt gói <b>{checkoutPlan.name}</b> trong 5 phút.
                </p>
                <a
                  href={zaloHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-brand text-sm font-semibold text-white"
                >
                  <MessageCircle className="size-4" /> {cfg.zaloButtonText || "Liên hệ qua Zalo"}
                </a>
              </div>
            ) : (
              (() => {
                const amount = parsePriceVnd(checkoutPlan.price);
                const prefix = (cfg.sepayPrefix || "GODA").replace(/[^A-Z0-9]/gi, "").toUpperCase() || "GODA";
                const planCode = checkoutPlan.id.replace(/[^A-Z0-9]/gi, "").toUpperCase();
                const uidCode = (userId || "").slice(0, 12);
                const transferCode = `${prefix} ${planCode} ${uidCode}`.trim();
                const qrUrl = `https://qr.sepay.vn/img?acc=${encodeURIComponent(cfg.sepayAccount)}&bank=${encodeURIComponent(cfg.sepayBank)}&amount=${amount}&des=${encodeURIComponent(transferCode)}&template=compact`;

                return (
                  <div className="mt-4 space-y-4">
                    <div className="flex justify-center rounded-2xl border border-line bg-canvas p-4">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={qrUrl} alt="VietQR SePay" className="size-56 rounded-xl bg-white object-contain p-1 shadow-soft" />
                    </div>

                    <div className="space-y-2 rounded-2xl border border-line bg-canvas/70 p-3.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-ink-3">Ngân hàng</span>
                        <b className="text-ink">{cfg.sepayBank}</b>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-ink-3">Số tài khoản</span>
                        <button type="button" onClick={() => copy("acc", cfg.sepayAccount)} className="inline-flex cursor-pointer items-center gap-1 font-mono font-semibold text-ink hover:text-brand">
                          {cfg.sepayAccount} {copiedKey === "acc" ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3" />}
                        </button>
                      </div>
                      {cfg.sepayAccountName && (
                        <div className="flex items-center justify-between">
                          <span className="text-ink-3">Chủ tài khoản</span>
                          <b className="text-ink">{cfg.sepayAccountName}</b>
                        </div>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="text-ink-3">Số tiền</span>
                        <b className="text-sm text-brand">{amount.toLocaleString("vi-VN")}đ</b>
                      </div>
                      <div className="flex items-center justify-between border-t border-line-subtle pt-2">
                        <span className="text-ink-3">Nội dung CK</span>
                        <button type="button" onClick={() => copy("des", transferCode)} className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-white px-2 py-1 font-mono font-bold text-ink ring-1 ring-line hover:text-brand">
                          {transferCode} {copiedKey === "des" ? <Check className="size-3.5 text-ok" /> : <Copy className="size-3" />}
                        </button>
                      </div>
                    </div>

                    <p className="text-center text-[11.5px] text-ink-3">
                      Hệ thống tự động kích hoạt gói <b>{checkoutPlan.name}</b> ngay khi nhận được chuyển khoản (10–30 giây). Cần hỗ trợ?{" "}
                      <a href={zaloHref} target="_blank" rel="noopener noreferrer" className="font-medium text-brand hover:underline">
                        Nhắn Zalo
                      </a>
                    </p>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
