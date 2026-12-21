"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronDown, Copy, Eye, EyeOff, GripVertical, ImageUp, Laptop, Loader2, Plus, RotateCcw, Save, Smartphone, Trash2, X,
} from "lucide-react";
import { api, Button, cx, Field, Input, Logo, Segmented, Select, Switch, Textarea, useToast } from "../ui";
import { extractCampaignSlug, FEATURE_ICONS, newSection, SECTION_LABEL, type HomeSection, type LoginSettings, type NavLinkItem, type SectionType, type SiteScope, type SiteSettings } from "@/lib/siteTypes";
import { ICONS } from "../home/HomeView";
import { useFitBox } from "../useFitBox";
import { SharedDomainsCard } from "./SharedDomainsCard";

type Tab = "brand" | "home" | "login" | "seo";

async function upload(file: File) {
  const fd = new FormData();
  fd.append("file", file);
  return (await api<{ url: string }>("/api/upload", { method: "POST", body: fd })).url;
}

function ImageField({ label, value, onChange, hint, wide }: { label: string; value: string; onChange: (u: string) => void; hint?: string; wide?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);
  const toast = useToast();
  return (
    <Field label={label} hint={hint}>
      <div className="flex items-center gap-3">
        <div className={cx("checker grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line", wide ? "h-14 w-[106px]" : "size-14")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {value ? <img src={value} alt="" className="size-full object-contain" /> : <ImageUp className="size-5 text-ink-3" />}
        </div>
        <Button variant="secondary" size="sm" loading={loading} onClick={() => ref.current?.click()}>Tải lên</Button>
        {value && <Button variant="ghost" size="sm" onClick={() => onChange("")}><X className="size-3.5" /> Xoá</Button>}
        <input ref={ref} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setLoading(true);
          try { onChange(await upload(f)); } catch (err) { toast((err as Error).message, "bad"); } finally { setLoading(false); }
        }} />
      </div>
    </Field>
  );
}

/** Generic drag-to-reorder for a list (HTML5 DnD + keyboard-free up/down fallback). */
function useReorder<T>(list: T[], set: (l: T[]) => void) {
  const from = useRef<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const handlers = (i: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { from.current = i; e.dataTransfer.effectAllowed = "move"; },
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(i); },
    onDragLeave: () => setOver((o) => (o === i ? null : o)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const f = from.current;
      setOver(null);
      from.current = null;
      if (f === null || f === i) return;
      const next = [...list];
      const [m] = next.splice(f, 1);
      next.splice(i, 0, m);
      set(next);
    },
    onDragEnd: () => { from.current = null; setOver(null); },
  });
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= list.length) return;
    const next = [...list];
    [next[i], next[j]] = [next[j], next[i]];
    set(next);
  };
  return { handlers, over, move };
}

export interface SiteEditorProps {
  initial: SiteSettings;
  defaults: SiteSettings;
  scope: SiteScope;
  endpoint: string;
  previewSrc: string;
  ogPreview: string;
  title: string;
  publicUrl?: string;
}

export function SiteEditor({ initial, defaults, scope, endpoint, previewSrc, ogPreview, title, publicUrl }: SiteEditorProps) {
  const router = useRouter();
  const toast = useToast();
  const [site, setSite] = useState<SiteSettings>(initial);
  const [saved, setSaved] = useState(JSON.stringify(initial));
  const [tab, setTab] = useState<Tab>("home");
  const [open, setOpen] = useState<string | null>(initial.home.sections[0]?.id ?? null);
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [saving, setSaving] = useState(false);
  const [scrollTo, setScrollTo] = useState<string | null>(null);
  const iframe = useRef<HTMLIFrameElement>(null);
  const dirty = JSON.stringify(site) !== saved;

  const push = useCallback(() => {
    iframe.current?.contentWindow?.postMessage({ type: "goda:site-draft", site, selected: tab === "brand" ? "__brand" : open, scrollTo }, location.origin);
  }, [site, open, tab, scrollTo]);
  useEffect(() => { push(); }, [push]);
  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      if (e.data?.type === "goda:site-ready") push();
      if (e.data?.type === "goda:site-select") {
        const id = e.data.id as string;
        if (id === "__brand") setTab("brand");
        else if (id === "__footer") { setTab("home"); setOpen("__footer"); }
        else { setTab("home"); setOpen(id); }
        setTimeout(() => document.getElementById("card-" + id)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
      }
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [push]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setBrand = (p: Partial<SiteSettings["brand"]>) => setSite((s) => ({ ...s, brand: { ...s.brand, ...p } }));
  const setNav = (nav: NavLinkItem[]) => setSite((s) => ({ ...s, nav }));
  const setLogin = (p: Partial<LoginSettings>) => setSite((s) => ({ ...s, login: { ...s.login, ...p } }));
  const setSeo = (p: Partial<SiteSettings["seo"]>) => setSite((s) => ({ ...s, seo: { ...s.seo, ...p } }));
  const sections = site.home.sections;
  const setSections = (l: HomeSection[]) => setSite((s) => ({ ...s, home: { ...s.home, v: 4, sections: l } }));
  const updSection = (id: string, p: Partial<HomeSection>) => {
    setSections(sections.map((x) => (x.id === id ? ({ ...x, ...p } as HomeSection) : x)));
    setScrollTo(id);
  };
  const reorder = useReorder(sections, setSections);

  async function save() {
    setSaving(true);
    try {
      await api(endpoint, { method: "PUT", json: site });
      setSaved(JSON.stringify(site));
      toast(scope === "platform" ? "Đã lưu — giao diện mới áp dụng ngay cho toàn hệ thống" : "Đã lưu — thương hiệu áp dụng cho trang chủ, trang chiến dịch & dashboard của bạn");
      router.refresh();
    } catch (e) {
      toast((e as Error).message, "bad");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="-mx-4 -mt-5 sm:-mx-6 lg:-mx-7 lg:-mt-6">
      <div className="sticky top-14 z-20 flex flex-wrap items-center gap-3 border-b border-line bg-canvas/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:top-0 lg:px-7">
        <div className="min-w-0 flex-1">
          <h1 className="text-lg font-semibold">{title}</h1>
          <p className="text-xs text-ink-3">
            {dirty ? "Có thay đổi chưa lưu" : "Đã lưu"} · Bấm vào bất kỳ phần nào trên bản xem trước để sửa
            {publicUrl && <> · <a href={publicUrl} target="_blank" className="font-medium text-brand hover:underline">Mở trang chủ thương hiệu ↗</a></>}
          </p>
        </div>
        <Button variant="ghost" onClick={() => { if (confirm("Khôi phục toàn bộ giao diện về mặc định? (chưa lưu cho tới khi bấm Lưu)")) setSite(defaults); }}><RotateCcw className="size-4" /> Mặc định</Button>
        <Button onClick={save} loading={saving} disabled={!dirty}><Save className="size-4" /> Lưu & áp dụng</Button>
      </div>

      <div className="grid gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)] lg:px-7">
        <div className="min-w-0 space-y-4">
          <Segmented<Tab>
            value={tab}
            onChange={setTab}
            className="w-full"
            options={
              scope === "platform"
                ? [
                    { value: "brand", label: "Thương hiệu" },
                    { value: "home", label: "Trang chủ" },
                    { value: "login", label: "Đăng nhập" },
                    { value: "seo", label: "SEO" },
                  ]
                : [
                    { value: "brand", label: "Thương hiệu" },
                    { value: "home", label: "Trang chủ" },
                    { value: "seo", label: "SEO & chia sẻ" },
                  ]
            }
          />

          {tab === "brand" && (
            <div className="space-y-4">
              <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft" id="card-__brand">
                <div className="rounded-xl border border-line bg-canvas/70 px-4 py-3">
                  <div className="mb-1.5 text-[11px] font-medium text-ink-3">Xem trước cụm Logo trên thanh menu</div>
                  <Logo
                    brand={{
                      name: site.brand.name,
                      logoUrl: site.brand.logoUrl,
                      slogan: site.brand.slogan,
                      showNameWithLogo: site.brand.showNameWithLogo,
                    }}
                  />
                </div>
                <Field label="Tên thương hiệu" hint="Dấu “.” trong tên sẽ được tô màu chủ đạo, VD: PiX.GODA hoặc GODA.Frame">
                  <Input value={site.brand.name} onChange={(e) => setBrand({ name: e.target.value })} maxLength={40} />
                </Field>
                <Field label="Slogan bên dưới tên thương hiệu" hint="Hiện nhỏ gọn ngay dưới tên, VD: Find Your Moments">
                  <Input value={site.brand.slogan || ""} onChange={(e) => setBrand({ slogan: e.target.value })} maxLength={80} placeholder="VD: Find Your Moments" />
                </Field>
                <ImageField label="Logo / Biểu tượng" value={site.brand.logoUrl} onChange={(u) => setBrand({ logoUrl: u })} hint="PNG/WebP nền trong suốt. Có thể bật hiển thị kèm tên & slogan bên cạnh." wide />
                {site.brand.logoUrl && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-3.5 py-2.5">
                    <div>
                      <div className="text-sm font-medium text-ink">Hiện tên & slogan bên cạnh logo</div>
                      <div className="text-xs text-ink-3">Tắt nếu ảnh logo của bạn đã có sẵn chữ thương hiệu.</div>
                    </div>
                    <Switch checked={site.brand.showNameWithLogo !== false} onChange={(v) => setBrand({ showNameWithLogo: v })} />
                  </div>
                )}
                <ImageField label="Icon / favicon" value={site.brand.iconUrl} onChange={(u) => setBrand({ iconUrl: u })} hint="Ảnh vuông 512×512 — hiện trên tab trình duyệt và màn hình chính" />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Màu chủ đạo" hint="Nút, điểm nhấn toàn hệ thống">
                    <div className="flex items-center gap-2 rounded-xl border border-line p-1.5"><input type="color" value={site.brand.primary} onChange={(e) => setBrand({ primary: e.target.value })} className="h-8 w-10" /><span className="font-mono text-xs text-ink-3">{site.brand.primary}</span></div>
                  </Field>
                  <Field label="Màu chữ đậm / nền tối">
                    <div className="flex items-center gap-2 rounded-xl border border-line p-1.5"><input type="color" value={site.brand.ink} onChange={(e) => setBrand({ ink: e.target.value })} className="h-8 w-10" /><span className="font-mono text-xs text-ink-3">{site.brand.ink}</span></div>
                  </Field>
                </div>
                <div className="flex flex-wrap gap-2">
                  {[["#FF5A1F", "#0C0A09"], ["#F37021", "#0A2463"], ["#2346FF", "#0B1233"], ["#0F9D74", "#0A2A20"], ["#D61F69", "#2B0A18"], ["#7C3AED", "#1E1B4B"]].map(([p, k]) => (
                    <button key={p} onClick={() => setBrand({ primary: p, ink: k })} className="flex overflow-hidden rounded-full ring-1 ring-line transition hover:scale-105"><span className="size-7" style={{ background: p }} /><span className="size-7" style={{ background: k }} /></button>
                  ))}
                </div>
              </section>

              <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-soft">
                <div>
                  <h3 className="text-sm font-semibold text-ink">Liên kết trên thanh Menu</h3>
                  <p className="mt-0.5 text-xs text-ink-3">Hiển thị trên thanh điều hướng desktop và trong menu 3 gạch (☰) trên điện thoại. Hỗ trợ neo trang (#demo, #how), trang nội bộ (/login) hoặc link ngoài (https://...).</p>
                </div>
                <ItemList
                  items={site.nav || []}
                  max={10}
                  set={setNav}
                  make={() => ({ label: "Liên kết mới", href: "https://", newTab: false })}
                  render={(it, u) => (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <Input className="h-9 text-sm" value={it.label} onChange={(e) => u({ label: e.target.value })} placeholder="Tên menu" maxLength={50} />
                        <Input className="h-9 font-mono text-xs" value={it.href} onChange={(e) => u({ href: e.target.value })} placeholder="#demo hoặc https://..." maxLength={500} />
                      </div>
                      <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-ink-2">
                        <input type="checkbox" checked={Boolean(it.newTab)} onChange={(e) => u({ newTab: e.target.checked })} className="size-3.5 rounded" />
                        <span>Mở trong tab mới</span>
                      </label>
                    </>
                  )}
                />
              </section>
              {scope === "platform" && (
                <SharedDomainsCard
                  domains={site.sharedDomains || []}
                  onSync={(next) => {
                    setSite((s) => ({ ...s, sharedDomains: next }));
                    setSaved((prev) => {
                      try {
                        const parsed = JSON.parse(prev) as SiteSettings;
                        return JSON.stringify({ ...parsed, sharedDomains: next });
                      } catch {
                        return prev;
                      }
                    });
                  }}
                />
              )}
            </div>
          )}

          {tab === "login" && (
            <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
              <div>
                <h3 className="text-sm font-semibold text-ink">Nội dung khung đăng nhập (bên trái)</h3>
                <p className="mt-0.5 text-xs text-ink-3">Tuỳ chỉnh lời chào trên trang /login.</p>
              </div>
              <Field label="Tiêu đề chính">
                <Input value={site.login.heading} onChange={(e) => setLogin({ heading: e.target.value })} maxLength={120} />
              </Field>
              <Field label="Mô tả dưới tiêu đề">
                <Textarea rows={2} value={site.login.subheading} onChange={(e) => setLogin({ subheading: e.target.value })} maxLength={240} />
              </Field>

              <div className="border-t border-line pt-4">
                <h3 className="text-sm font-semibold text-ink">Cột giới thiệu (bên phải)</h3>
                <p className="mt-0.5 text-xs text-ink-3">Chỉnh màu nền, màu chữ, ảnh minh hoạ và thông điệp thương hiệu.</p>
              </div>
              <Field label="Nhãn nhỏ phía trên">
                <Input value={site.login.badge} onChange={(e) => setLogin({ badge: e.target.value })} maxLength={100} />
              </Field>
              <Field label="Tiêu đề nổi bật">
                <Textarea rows={2} value={site.login.title} onChange={(e) => setLogin({ title: e.target.value })} maxLength={180} />
              </Field>
              <Field label="Mô tả chi tiết">
                <Textarea rows={3} value={site.login.desc} onChange={(e) => setLogin({ desc: e.target.value })} maxLength={300} />
              </Field>
              <ImageField label="Ảnh minh hoạ riêng" value={site.login.imageUrl} onChange={(u) => setLogin({ imageUrl: u })} hint="Để trống: dùng 2 thẻ frame mẫu mặc định." wide />
              <div className="grid grid-cols-3 gap-2">
                <Field label="Màu nền">
                  <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-line p-1.5">
                    <input type="color" value={site.login.bgColor} onChange={(e) => setLogin({ bgColor: e.target.value })} className="h-7 w-7 shrink-0" />
                    <span className="truncate font-mono text-[11px] text-ink-3">{site.login.bgColor}</span>
                  </div>
                </Field>
                <Field label="Màu chữ">
                  <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-line p-1.5">
                    <input type="color" value={site.login.textColor} onChange={(e) => setLogin({ textColor: e.target.value })} className="h-7 w-7 shrink-0" />
                    <span className="truncate font-mono text-[11px] text-ink-3">{site.login.textColor}</span>
                  </div>
                </Field>
                <Field label="Điểm nhấn">
                  <div className="flex min-w-0 items-center gap-1.5 rounded-xl border border-line p-1.5">
                    <input type="color" value={site.login.accentColor} onChange={(e) => setLogin({ accentColor: e.target.value })} className="h-7 w-7 shrink-0" />
                    <span className="truncate font-mono text-[11px] text-ink-3">{site.login.accentColor}</span>
                  </div>
                </Field>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  { bg: "#0C0A09", tx: "#FFFFFF", ac: "#FF5A1F", label: "Tối mặc định" },
                  { bg: "#132248", tx: "#FFFFFF", ac: "#F0B55C", label: "Navy Gold" },
                  { bg: "#1E3A8A", tx: "#FFFFFF", ac: "#FACC15", label: "Cobalt" },
                  { bg: "#422A0A", tx: "#FFFDF7", ac: "#F0B55C", label: "Vàng đồng" },
                  { bg: "#F5F2EC", tx: "#1C1917", ac: "#FF5A1F", label: "Sáng kem" },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setLogin({ bgColor: p.bg, textColor: p.tx, accentColor: p.ac })}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line bg-canvas px-2.5 py-1 text-xs font-medium text-ink-2 transition hover:border-brand"
                  >
                    <span className="size-3 rounded-full border border-black/15" style={{ background: p.bg }} />
                    <span className="size-3 rounded-full border border-black/15" style={{ background: p.ac }} />
                    {p.label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {tab === "seo" && (
            <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-soft">
              <Field label="Tiêu đề trang (thẻ title)"><Input value={site.seo.title} onChange={(e) => setSeo({ title: e.target.value })} maxLength={120} /></Field>
              <Field label="Mô tả (meta description)"><Textarea rows={3} value={site.seo.description} onChange={(e) => setSeo({ description: e.target.value })} maxLength={300} /></Field>
              <ImageField label="Ảnh thumbnail mặc định khi chia sẻ link" value={site.seo.ogImage} onChange={(u) => setSeo({ ogImage: u })} hint="Tỉ lệ 1200×630. Để trống: hệ thống tự tạo ảnh từ tên & màu thương hiệu." wide />
              <div>
                <div className="mb-1.5 text-[13px] font-medium text-ink-2">Xem trước khi chia sẻ (Facebook / Zalo)</div>
                <div className="overflow-hidden rounded-xl border border-line">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={site.seo.ogImage || `${ogPreview}?v=${encodeURIComponent(saved.length + site.brand.primary)}`} alt="" className="aspect-[1200/630] w-full bg-stone-100 object-cover" />
                  <div className="bg-stone-50 p-3">
                    <div className="text-[11px] uppercase text-ink-3">{typeof location !== "undefined" ? location.host : ""}</div>
                    <div className="line-clamp-1 font-semibold">{site.seo.title}</div>
                    <div className="line-clamp-2 text-sm text-ink-3">{site.seo.description}</div>
                  </div>
                </div>
                {!site.seo.ogImage && <p className="mt-1.5 text-xs text-ink-3">Ảnh tự tạo cập nhật theo tên & màu sau khi bấm Lưu.</p>}
              </div>
            </section>
          )}

          {tab === "home" && (
            <>
              <div className="space-y-2">
                {sections.map((s, i) => (
                  <div
                    key={s.id}
                    id={"card-" + s.id}
                    {...reorder.handlers(i)}
                    className={cx("rounded-2xl border bg-white shadow-soft transition", reorder.over === i ? "border-brand ring-2 ring-brand/30" : "border-line", open === s.id && "ring-2 ring-brand/40", !s.visible && "opacity-60")}
                  >
                    <div className="flex items-center gap-2 px-3 py-2.5">
                      <GripVertical className="size-4 shrink-0 cursor-grab text-ink-3 active:cursor-grabbing" />
                      <button onClick={() => { setOpen(open === s.id ? null : s.id); setScrollTo(s.id); }} className="min-w-0 flex-1 text-left">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-ink-3">{SECTION_LABEL[s.type]}</div>
                        <div className="truncate text-sm font-medium">{"title" in s && s.title ? s.title : "—"}</div>
                      </button>
                      <div className="flex shrink-0 items-center">
                        <button title="Lên" onClick={() => reorder.move(i, -1)} className="rounded-lg p-1.5 text-ink-3 hover:bg-black/5 disabled:opacity-30" disabled={i === 0}>↑</button>
                        <button title="Xuống" onClick={() => reorder.move(i, 1)} className="rounded-lg p-1.5 text-ink-3 hover:bg-black/5 disabled:opacity-30" disabled={i === sections.length - 1}>↓</button>
                        <button title={s.visible ? "Ẩn" : "Hiện"} onClick={() => updSection(s.id, { visible: !s.visible })} className="rounded-lg p-1.5 text-ink-3 hover:bg-black/5">{s.visible ? <Eye className="size-4" /> : <EyeOff className="size-4" />}</button>
                        <button title="Nhân bản" onClick={() => { const c = { ...structuredClone(s), id: s.type + "-" + Math.random().toString(36).slice(2, 7) }; const n = [...sections]; n.splice(i + 1, 0, c); setSections(n); }} className="rounded-lg p-1.5 text-ink-3 hover:bg-black/5"><Copy className="size-4" /></button>
                        <button title="Xoá" onClick={() => confirm("Xoá khối này?") && setSections(sections.filter((x) => x.id !== s.id))} className="rounded-lg p-1.5 text-ink-3 hover:bg-red-50 hover:text-bad"><Trash2 className="size-4" /></button>
                        <ChevronDown className={cx("size-4 text-ink-3 transition", open === s.id && "rotate-180")} />
                      </div>
                    </div>
                    {open === s.id && <div className="space-y-3 border-t border-line p-4"><SectionForm s={s} upd={(p) => updSection(s.id, p)} /></div>}
                  </div>
                ))}
              </div>
              <AddSection scope={scope} onAdd={(t) => { const n = newSection(t); setSections([...sections, n]); setOpen(n.id); setScrollTo(n.id); }} />
              <section id="card-__footer" className={cx("rounded-2xl border border-line bg-white p-4 shadow-soft", open === "__footer" && "ring-2 ring-brand/40")}>
                <Field label="Footer" hint="{year} sẽ tự thay bằng năm hiện tại"><Input value={site.footer} onChange={(e) => setSite((x) => ({ ...x, footer: e.target.value }))} maxLength={300} /></Field>
              </section>
            </>
          )}
        </div>

        <div className="lg:sticky lg:top-24 lg:flex lg:h-[calc(100dvh-8rem)] lg:flex-col">
          <div className="mb-3 flex items-center justify-between">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <Eye className="size-4" /> {tab === "login" ? "Xem trước trang đăng nhập (/login)" : "Xem trước trực tiếp"}
            </span>
            {tab !== "login" && (
              <Segmented value={device} onChange={setDevice} options={[{ value: "desktop", label: <Laptop className="size-4" /> }, { value: "mobile", label: <Smartphone className="size-4" /> }]} />
            )}
          </div>
          {tab === "login" ? <LoginPreview site={site} /> : <Preview iframeRef={iframe} device={device} src={previewSrc} />}
        </div>
      </div>
    </div>
  );
}

function LoginPreview({ site }: { site: SiteSettings }) {
  const l = site.login;
  return (
    <div className="grid flex-1 overflow-hidden rounded-2xl border border-line bg-canvas shadow-lift sm:grid-cols-2">
      <div className="flex flex-col p-6">
        <Logo
          brand={{
            name: site.brand.name,
            logoUrl: site.brand.logoUrl,
            slogan: site.brand.slogan,
            showNameWithLogo: site.brand.showNameWithLogo,
          }}
        />
        <div className="my-auto py-6">
          <div className="text-xl font-bold tracking-tight text-ink">{l.heading || "Chào mừng trở lại"}</div>
          <p className="mt-1.5 text-xs text-ink-3">{l.subheading || "Đăng nhập để quản lý frame và thiệp mời của bạn."}</p>
          <div className="mt-5 space-y-2.5">
            <div className="h-9 rounded-xl border border-line bg-white px-3 leading-9 text-xs text-ink-3">ban@congty.vn</div>
            <div className="h-9 rounded-xl border border-line bg-white px-3 leading-9 text-xs text-ink-3">••••••••</div>
            <div className="flex h-9 items-center justify-center rounded-xl text-xs font-semibold text-white" style={{ background: site.brand.primary }}>
              Đăng nhập
            </div>
          </div>
        </div>
      </div>

      <div className="relative flex flex-col justify-between overflow-hidden p-6" style={{ backgroundColor: l.bgColor, color: l.textColor }}>
        {l.badge ? (
          <div className="flex items-center gap-1.5 text-[11px] font-medium opacity-75">
            <span className="size-1.5 rounded-full" style={{ backgroundColor: l.accentColor }} />
            <span>{l.badge}</span>
          </div>
        ) : (
          <div />
        )}

        <div className="my-4">
          {l.imageUrl ? (
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/[0.06] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.imageUrl} alt="" className="max-h-44 w-full rounded-xl object-cover" />
            </div>
          ) : (
            <div className="flex items-center gap-3">
              {["/samples/avatar-ring.svg", "/samples/avatar-badge.svg"].map((src, i) => (
                <div key={src} className={cx("rounded-2xl border border-white/15 bg-white/[0.06] p-2", i === 1 && "translate-y-3")}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={src} alt="" className="size-20 rounded-xl bg-stone-200 object-contain p-1" />
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="text-base font-semibold leading-snug">{l.title}</div>
          {l.desc && <p className="mt-1.5 text-xs leading-relaxed opacity-75">{l.desc}</p>}
        </div>
      </div>
    </div>
  );
}

function Preview({ iframeRef, device, src }: { iframeRef: React.RefObject<HTMLIFrameElement | null>; device: "desktop" | "mobile"; src: string }) {
  const { ref, scaleFor } = useFitBox();
  const [loading, setLoading] = useState(true);
  const vw = device === "mobile" ? 390 : 1280;
  const vh = device === "mobile" ? 800 : 900;
  const scale = scaleFor(vw, vh);
  return (
    <div ref={ref} className="relative w-full lg:min-h-0 lg:flex-1">
      {loading && <div className="absolute inset-0 z-10 grid place-items-center"><Loader2 className="size-6 animate-spin text-ink-3" /></div>}
      <div className="mx-auto overflow-hidden rounded-2xl border border-line bg-white shadow-lift" style={{ width: vw * scale, height: vh * scale }}>
        <div style={{ transform: `scale(${scale})`, transformOrigin: "top left", width: vw }}>
          <iframe ref={iframeRef} src={src} title="Xem trước trang chủ" onLoad={() => setLoading(false)} style={{ width: vw, height: vh, border: 0, display: "block" }} />
        </div>
      </div>
    </div>
  );
}

function AddSection({ onAdd, scope }: { onAdd: (t: SectionType) => void; scope: SiteScope }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <Button variant="secondary" className="w-full border-dashed" onClick={() => setOpen((x) => !x)}><Plus className="size-4" /> Thêm khối nội dung</Button>
      {open && (
        <div className="absolute inset-x-0 top-12 z-20 grid grid-cols-2 gap-2 rounded-2xl border border-line bg-white p-2 shadow-lift">
          {(Object.keys(SECTION_LABEL) as SectionType[]).filter((t) => scope === "portal" || t !== "campaigns").map((t) => (
            <button key={t} onClick={() => { onAdd(t); setOpen(false); }} className="rounded-xl px-3 py-2.5 text-left text-sm font-medium hover:bg-stone-50">{SECTION_LABEL[t]}</button>
          ))}
        </div>
      )}
    </div>
  );
}

function ItemList<T>({ items, set, render, make, max }: { items: T[]; set: (l: T[]) => void; render: (it: T, upd: (p: Partial<T>) => void) => React.ReactNode; make: () => T; max: number }) {
  const r = useReorder(items, set);
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} {...r.handlers(i)} className={cx("flex gap-2 rounded-xl border bg-stone-50/60 p-2.5", r.over === i ? "border-brand" : "border-line")}>
          <GripVertical className="mt-2 size-4 shrink-0 cursor-grab text-ink-3" />
          <div className="min-w-0 flex-1 space-y-2">{render(it, (p) => set(items.map((x, j) => (j === i ? { ...x, ...p } : x))))}</div>
          <button onClick={() => set(items.filter((_, j) => j !== i))} className="h-fit rounded-lg p-1.5 text-ink-3 hover:bg-red-50 hover:text-bad"><Trash2 className="size-4" /></button>
        </div>
      ))}
      {items.length < max && <Button size="sm" variant="ghost" onClick={() => set([...items, make()])}><Plus className="size-3.5" /> Thêm mục</Button>}
    </div>
  );
}

function SectionForm({ s, upd }: { s: HomeSection; upd: (p: Partial<HomeSection>) => void }) {
  switch (s.type) {
    case "hero":
      return (
        <>
          <Field label="Nhãn nhỏ phía trên"><Input value={s.badge} onChange={(e) => upd({ badge: e.target.value })} /></Field>
          <Field label="Tiêu đề lớn"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Cụm từ được tô gradient" hint="Phải nằm trong tiêu đề"><Input value={s.highlight} onChange={(e) => upd({ highlight: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={3} value={s.subtitle} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Nút chính"><Input value={s.ctaPrimary} onChange={(e) => upd({ ctaPrimary: e.target.value })} /></Field>
            <Field label="Nút phụ"><Input value={s.ctaSecondary} onChange={(e) => upd({ ctaSecondary: e.target.value })} /></Field>
          </div>
          <div className="space-y-3 rounded-xl border border-line bg-canvas/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-ink">Tự động lấy Frame đang Hot nhất</div>
                <div className="text-[11px] text-ink-3">Bật để tự chọn chiến dịch đang có nhiều lượt dùng nhất và gắn nhãn “Frame đang Hot”.</div>
              </div>
              <Switch checked={Boolean(s.autoHot)} onChange={(v) => upd({ autoHot: v })} />
            </div>
            {!s.autoHot && (
              <Field
                label="Hoặc nhúng chiến dịch chỉ định bằng tay"
                hint="Dán slug (VD: nghitet2027) hoặc link /f/... — khách có thể up ảnh, dùng AI căn mặt, tách nền, hiệu ứng chữ & tải ảnh thật."
              >
                <Input
                  value={s.campaignSlug || ""}
                  onChange={(e) => upd({ campaignSlug: e.target.value })}
                  placeholder="VD: nghitet2027"
                  className="font-mono text-xs"
                />
              </Field>
            )}
          </div>
          <ImageField label="Ảnh tĩnh minh hoạ bên phải (nếu không dùng khung tương tác)" value={s.image} onChange={(u) => upd({ image: u })} hint="Để trống để hiển thị khung tương tác trực tiếp ở trên" />
        </>
      );
    case "demo":
      return (
        <>
          <Field label="Nhãn nhỏ phía trên"><Input value={s.badge} onChange={(e) => upd({ badge: e.target.value })} /></Field>
          <Field label="Tiêu đề khối"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={3} value={s.subtitle} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>
          <div className="border-t border-line pt-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-ink-3">Nhúng chiến dịch thật (tuỳ chọn)</div>
            <p className="mt-1 text-xs text-ink-3">
              Dán <strong>mã nhúng &lt;iframe&gt;</strong>, <strong>link chiến dịch</strong> hoặc <strong>slug</strong> (VD: <code className="rounded bg-stone-100 px-1">yep-2026</code>). Khách tạo ảnh ngay tại đây và hệ thống đo lường trực tiếp dưới nguồn <code className="rounded bg-stone-100 px-1">home-demo</code>. Để trống = dùng khung mô phỏng mặc định.
            </p>
          </div>
          <ItemList
            items={s.campaigns || []}
            max={5}
            set={(campaigns) => upd({ campaigns })}
            make={() => ({ label: "Frame Avatar thực tế", slug: "", showDemoLink: true, showReportLink: true })}
            render={(it, u) => {
              const resolved = extractCampaignSlug(it.slug);
              return (
                <>
                  <Input className="h-9 text-sm" value={it.label} onChange={(e) => u({ label: e.target.value })} placeholder="Tên tab hiển thị (VD: Frame Avatar 2026)" maxLength={50} />
                  <Textarea
                    rows={2}
                    className="font-mono text-xs"
                    value={it.slug}
                    onChange={(e) => u({ slug: e.target.value })}
                    placeholder="Dán slug (yep-2026), link (/f/yep-2026) hoặc nguyên đoạn mã <iframe ...>"
                    maxLength={600}
                  />
                  {resolved ? (
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-emerald-700">
                      <span>✓ Đã nhận diện chiến dịch: <strong>/f/{resolved}</strong></span>
                      <span>· Báo cáo: <strong>/r/{resolved}</strong></span>
                    </div>
                  ) : it.slug.trim() ? (
                    <div className="text-[11px] text-amber-700">Chưa nhận diện được slug hợp lệ từ đoạn nhập trên.</div>
                  ) : null}
                  <div className="flex flex-wrap gap-4 pt-0.5 text-xs text-ink-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={it.showDemoLink !== false} onChange={(e) => u({ showDemoLink: e.target.checked })} className="size-3.5 rounded" />
                      <span>Hiện link trải nghiệm đầy đủ</span>
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={it.showReportLink !== false} onChange={(e) => u({ showReportLink: e.target.checked })} className="size-3.5 rounded" />
                      <span>Hiện link báo cáo đo lường</span>
                    </label>
                  </div>
                </>
              );
            }}
          />
          {(s.campaigns || []).length > 0 && (
            <Field label={`Chiều cao khung nhúng (${s.embedHeight || 700}px)`}>
              <input
                type="range"
                min={520}
                max={1050}
                step={20}
                value={s.embedHeight || 700}
                onChange={(e) => upd({ embedHeight: Number(e.target.value) })}
                className="w-full"
              />
            </Field>
          )}
        </>
      );
    case "steps":
      return (
        <>
          <Field label="Tiêu đề khối (không bắt buộc)"><Input value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <ItemList items={s.items} max={6} set={(items) => upd({ items })} make={() => ({ title: "Bước mới", desc: "" })} render={(it, u) => (
            <>
              <Input className="h-9 text-sm" value={it.title} onChange={(e) => u({ title: e.target.value })} placeholder="Tiêu đề" />
              <Textarea rows={2} className="text-sm" value={it.desc} onChange={(e) => u({ desc: e.target.value })} placeholder="Mô tả" />
            </>
          )} />
        </>
      );
    case "usecases":
      return (
        <>
          <Field label="Nhãn nhỏ phía trên"><Input value={s.badge} onChange={(e) => upd({ badge: e.target.value })} /></Field>
          <Field label="Tiêu đề khối"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <div className="pt-1 text-xs font-semibold uppercase tracking-wider text-ink-3">Thẻ ứng dụng thực tế</div>
          <ItemList
            items={s.items}
            max={8}
            set={(items) => upd({ items })}
            make={() => ({ tag: "Ứng dụng", title: "Kịch bản mới", desc: "Mô tả ngắn", sample: "Ví dụ 2026", accent: "#FF5A1F", tint: "#FFF7ED" })}
            render={(it, u) => (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <Input className="h-9 text-xs" value={it.tag} onChange={(e) => u({ tag: e.target.value })} placeholder="Nhãn nhóm" />
                  <Input className="h-9 text-xs" value={it.sample} onChange={(e) => u({ sample: e.target.value })} placeholder="Chữ minh hoạ" />
                </div>
                <Input className="h-9 text-sm" value={it.title} onChange={(e) => u({ title: e.target.value })} placeholder="Tiêu đề thẻ" />
                <Textarea rows={2} className="text-sm" value={it.desc} onChange={(e) => u({ desc: e.target.value })} placeholder="Mô tả" />
                <div className="flex items-center gap-3 text-xs text-ink-3">
                  <label className="flex items-center gap-1.5">
                    <span>Màu nhấn</span>
                    <input type="color" value={it.accent} onChange={(e) => u({ accent: e.target.value })} className="h-6 w-8 rounded" />
                  </label>
                  <label className="flex items-center gap-1.5">
                    <span>Nền nhẹ</span>
                    <input type="color" value={it.tint} onChange={(e) => u({ tint: e.target.value })} className="h-6 w-8 rounded" />
                  </label>
                </div>
              </>
            )}
          />
          <div className="pt-2 text-xs font-semibold uppercase tracking-wider text-ink-3">Thanh chỉ số nổi bật</div>
          <ItemList
            items={s.metrics}
            max={6}
            set={(metrics) => upd({ metrics })}
            make={() => ({ value: "100%", label: "Mô tả chỉ số" })}
            render={(m, u) => (
              <div className="grid grid-cols-[100px_1fr] gap-2">
                <Input className="h-9 text-sm font-semibold" value={m.value} onChange={(e) => u({ value: e.target.value })} placeholder="3 phút" />
                <Input className="h-9 text-sm" value={m.label} onChange={(e) => u({ label: e.target.value })} placeholder="Mô tả ngắn" />
              </div>
            )}
          />
        </>
      );
    case "features":
      return (
        <>
          <Field label="Tiêu đề khối"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <ItemList items={s.items} max={12} set={(items) => upd({ items })} make={() => ({ icon: "sparkles" as const, title: "Tính năng mới", desc: "" })} render={(it, u) => {
            const I = ICONS[it.icon];
            return (
              <>
                <div className="flex gap-2">
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-brand"><I className="size-4" /></span>
                    <Select className="h-9 w-[110px] pl-8 text-xs" value={it.icon} onChange={(e) => u({ icon: e.target.value as typeof it.icon })}>
                      {FEATURE_ICONS.map((k) => <option key={k} value={k}>{k}</option>)}
                    </Select>
                  </div>
                  <Input className="h-9 text-sm" value={it.title} onChange={(e) => u({ title: e.target.value })} placeholder="Tiêu đề" />
                </div>
                <Textarea rows={2} className="text-sm" value={it.desc} onChange={(e) => u({ desc: e.target.value })} placeholder="Mô tả" />
              </>
            );
          }} />
        </>
      );
    case "community":
      return (
        <>
          <Field label="Nhãn nhỏ phía trên"><Input value={s.badge} onChange={(e) => upd({ badge: e.target.value })} /></Field>
          <Field label="Tiêu đề khối"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={2} value={s.subtitle} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>
          <div className="grid grid-cols-2 gap-2.5">
            <Field label="Tab xếp hạng mặc định">
              <Select value={s.defaultSort || "trending"} onChange={(e) => upd({ defaultSort: e.target.value as "trending" | "week" | "month" })}>
                <option value="trending">🔥 Đang Trend (48h)</option>
                <option value="week">🏆 Top Tuần (7 ngày)</option>
                <option value="month">📅 Top Tháng (30 ngày)</option>
              </Select>
            </Field>
            <Field label="Số mẫu hiển thị (3–18)">
              <Input type="number" min={3} max={18} value={s.limit || 6} onChange={(e) => upd({ limit: Math.max(3, Math.min(18, Number(e.target.value) || 6)) })} className="h-10" />
            </Field>
          </div>
          <p className="rounded-xl bg-stone-50 p-3 text-xs text-ink-3">
            Tự động lấy các frame/thiệp mà người dùng bật <b>Chia sẻ lên Cộng đồng</b>. Bạn có thể thêm mục <b>Cộng đồng</b> trỏ về <code className="rounded bg-white px-1">/community</code> hoặc <code className="rounded bg-white px-1">#community</code> trên thanh menu.
          </p>
        </>
      );
    case "pricing":
      return (
        <>
          <Field label="Nhãn nhỏ phía trên"><Input value={s.badge} onChange={(e) => upd({ badge: e.target.value })} /></Field>
          <Field label="Tiêu đề khối"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={2} value={s.subtitle} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>

          <div className="space-y-2 rounded-xl border border-line bg-canvas/70 p-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">Hiển thị giá tiền của từng gói</span>
              <Switch checked={s.showPrices !== false} onChange={(v) => upd({ showPrices: v })} />
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-ink">Hiển thị bảng so sánh chi tiết bên dưới</span>
              <Switch checked={s.showComparison !== false} onChange={(v) => upd({ showComparison: v })} />
            </div>
          </div>

          <Field label="Hành vi khi khách bấm nâng cấp / mua gói">
            <Select value={s.actionMode || "zalo"} onChange={(e) => upd({ actionMode: e.target.value as "zalo" | "external" | "sepay" | "hybrid" })}>
              <option value="zalo">Chỉ liên hệ qua Zalo (điền SĐT)</option>
              <option value="external">Chuyển sang cổng mua gói tập trung (VD: goda.media)</option>
              <option value="sepay">Mua tự động qua SePay (VietQR)</option>
              <option value="hybrid">Kết hợp (Có giá số → SePay QR · Chữ &quot;Liên hệ&quot; → Zalo)</option>
            </Select>
          </Field>

          {s.actionMode === "external" && (
            <div className="space-y-2.5 rounded-xl border border-line bg-canvas/70 p-3">
              <div className="text-xs font-semibold text-ink">Cổng thanh toán / mua gói tập trung</div>
              <Field label="URL trang mua gói" hint="Tự động gắn thêm ?app=frame&plan=...&uid=... khi khách bấm">
                <Input
                  value={s.externalUrl || ""}
                  onChange={(e) => upd({ externalUrl: e.target.value })}
                  placeholder="https://goda.media/pricing"
                  className="h-9 font-mono text-xs"
                />
              </Field>
              <Field label="Chữ nút chuyển hướng">
                <Input
                  value={s.externalButtonText || "Mua gói tại GODA"}
                  onChange={(e) => upd({ externalButtonText: e.target.value })}
                  className="h-9 text-xs"
                />
              </Field>
            </div>
          )}

          {(s.actionMode === "zalo" || s.actionMode === "hybrid" || !s.actionMode) && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Số điện thoại Zalo" hint="VD: 0901234567 (để trống sẽ lấy theo cấu hình Gói)">
                  <Input value={s.zaloPhone || ""} onChange={(e) => upd({ zaloPhone: e.target.value })} placeholder="0901234567" className="font-mono text-xs" />
                </Field>
                <Field label="Chữ nút Zalo / Liên hệ">
                  <Input value={s.zaloButtonText || "Liên hệ qua Zalo"} onChange={(e) => upd({ zaloButtonText: e.target.value })} />
                </Field>
              </div>
            </div>
          )}

          {(s.actionMode === "sepay" || s.actionMode === "hybrid") && (
            <div className="space-y-2.5 rounded-xl border border-line bg-canvas/70 p-3">
              <div className="text-xs font-semibold text-ink">Cấu hình thanh toán tự động SePay (VietQR)</div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Mã ngân hàng" hint="MB, VCB, TCB, ACB, TPB...">
                  <Input value={s.sepayBank || ""} onChange={(e) => upd({ sepayBank: e.target.value })} placeholder="MB" className="h-9 font-mono text-xs" />
                </Field>
                <Field label="Số tài khoản">
                  <Input value={s.sepayAccount || ""} onChange={(e) => upd({ sepayAccount: e.target.value })} placeholder="0123456789" className="h-9 font-mono text-xs" />
                </Field>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Tên chủ tài khoản">
                  <Input value={s.sepayAccountName || ""} onChange={(e) => upd({ sepayAccountName: e.target.value })} placeholder="CONG TY GODA MEDIA" className="h-9 text-xs" />
                </Field>
                <Field label="Tiền tố nội dung CK">
                  <Input value={s.sepayPrefix || "GODA"} onChange={(e) => upd({ sepayPrefix: e.target.value })} placeholder="GODA" className="h-9 font-mono text-xs" />
                </Field>
              </div>
              <Field label="Chữ nút thanh toán SePay">
                <Input value={s.sepayButtonText || "Thanh toán QR (SePay)"} onChange={(e) => upd({ sepayButtonText: e.target.value })} className="h-9 text-xs" />
              </Field>
              <p className="text-[11px] text-ink-3">
                Webhook tự nâng cấp trên SePay: <code className="rounded bg-white px-1">/api/webhooks/sepay</code>. Giá tiền & danh sách gói tự đồng bộ từ mục <b>Gói dịch vụ (/admin/plans)</b>.
              </p>
            </div>
          )}

          <Field label="ID gói nổi bật (gắn nhãn Phổ biến nhất)" hint="VD: pro hoặc business">
            <Input value={s.highlightedPlanId || "pro"} onChange={(e) => upd({ highlightedPlanId: e.target.value })} className="font-mono text-xs" />
          </Field>
          <p className="rounded-xl bg-stone-50 p-3 text-xs text-ink-3">
            Mẹo: Bạn có thể thêm mục <b>Bảng giá</b> với đường dẫn <code className="rounded bg-white px-1">#pricing</code> ở tab <b>Thương hiệu & Menu</b> để khách bấm thẳng từ thanh menu.
          </p>
        </>
      );
    case "cta":
      return (
        <>
          <Field label="Tiêu đề"><Textarea rows={2} value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={2} value={s.desc} onChange={(e) => upd({ desc: e.target.value })} /></Field>
          <Field label="Chữ trên nút"><Input value={s.button} onChange={(e) => upd({ button: e.target.value })} /></Field>
        </>
      );
    case "campaigns":
      return (
        <>
          <Field label="Tiêu đề"><Input value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Mô tả"><Textarea rows={2} value={s.subtitle} onChange={(e) => upd({ subtitle: e.target.value })} /></Field>
          <p className="rounded-xl bg-stone-50 p-3 text-xs text-ink-3">Tự động hiện các chiến dịch đã xuất bản của bạn, kèm ảnh thumbnail chia sẻ.</p>
        </>
      );
    case "text":
      return (
        <>
          <Field label="Tiêu đề"><Input value={s.title} onChange={(e) => upd({ title: e.target.value })} /></Field>
          <Field label="Nội dung"><Textarea rows={6} value={s.body} onChange={(e) => upd({ body: e.target.value })} /></Field>
        </>
      );
  }
}
