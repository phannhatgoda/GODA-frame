"use client";
import { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, Copy, ExternalLink, Globe, Link2, Plus, RefreshCw, Save, Trash2, XCircle } from "lucide-react";
import { api, Badge, Button, Field, Input, useToast } from "../ui";

interface DnsCheckResult {
  domain: string;
  dns: { routeOk: boolean; found: { a: string[]; cname: string[] } };
  vercel: { ok: boolean; message?: string };
  platform: { verified: boolean; challenges: { type: string; domain: string; value: string }[] } | null;
  automation: boolean;
  target: string;
  apexA: string;
}

interface VercelConfigInfo {
  configured: boolean;
  source: "db" | "env" | "none";
  projectId: string;
  teamId: string;
  tokenHint: string;
}

function dnsRecordFor(host: string, target = "cname.vercel-dns.com", apexA = "76.76.21.21") {
  const labels = host.split(".");
  const zoneLen =
    /^(com|net|org|edu|gov|ac|info|biz|name|pro|health|int)$/.test(labels[labels.length - 2] || "") &&
    (labels[labels.length - 1] || "").length === 2
      ? 3
      : 2;
  const isSub = labels.length > zoneLen;
  const rel = labels.slice(0, labels.length - zoneLen).join(".");
  return isSub
    ? { type: "CNAME", name: rel, value: target }
    : { type: "A", name: "@", value: apexA };
}

export function SharedDomainsCard({
  domains,
  onSync,
}: {
  domains: string[];
  onSync: (next: string[]) => void;
}) {
  const toast = useToast();
  const [input, setInput] = useState("");
  const [adding, setAdding] = useState(false);
  const [checking, setChecking] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [checks, setChecks] = useState<Record<string, DnsCheckResult>>({});

  // In-app Vercel auto-attach settings (works for both shared domains & customer custom domains)
  const [vcOpen, setVcOpen] = useState(false);
  const [vcInfo, setVcInfo] = useState<VercelConfigInfo | null>(null);
  const [vcToken, setVcToken] = useState("");
  const [vcProjectId, setVcProjectId] = useState("");
  const [vcTeamId, setVcTeamId] = useState("");
  const [vcSaving, setVcSaving] = useState(false);
  const [vcStatus, setVcStatus] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<{ vercelConfig: VercelConfigInfo }>("/api/admin/shared-domains")
      .then((res) => {
        if (res.vercelConfig) {
          setVcInfo(res.vercelConfig);
          setVcProjectId(res.vercelConfig.projectId || "");
          setVcTeamId(res.vercelConfig.teamId || "");
        }
      })
      .catch(() => {});
  }, []);

  async function saveVercel(e: React.FormEvent) {
    e.preventDefault();
    setVcSaving(true);
    setVcStatus(null);
    try {
      const res = await api<{
        check: { ok: boolean; projectName?: string; message?: string };
        vercelConfig: VercelConfigInfo;
      }>("/api/admin/shared-domains", {
        method: "PUT",
        json: { token: vcToken, projectId: vcProjectId, teamId: vcTeamId },
      });
      setVcInfo(res.vercelConfig);
      setVcToken("");
      if (res.check.ok) {
        const text = `Đã kết nối thành công tới project Vercel: ${res.check.projectName}`;
        setVcStatus({ ok: true, text });
        toast(text);
      } else {
        const text = `Đã lưu nhưng kết nối Vercel lỗi: ${res.check.message || "Không xác định"}`;
        setVcStatus({ ok: false, text });
        toast(text, "bad");
      }
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setVcSaving(false);
    }
  }

  async function handleAdd(e?: React.FormEvent) {
    e?.preventDefault();
    const raw = input.trim();
    if (!raw) return;
    setAdding(true);
    try {
      const res = await api<DnsCheckResult & { domains: string[] }>("/api/admin/shared-domains", {
        method: "POST",
        json: { domain: raw },
      });
      setInput("");
      onSync(res.domains);
      setChecks((prev) => ({ ...prev, [res.domain]: res }));
      if (res.dns.routeOk && res.vercel.ok) {
        toast(`Đã thêm ${res.domain} — DNS OK & đã tự gắn vào Vercel!`);
      } else if (!res.vercel.ok && res.vercel.message && res.vercel.message !== "manual") {
        toast(`Đã lưu ${res.domain}, nhưng Vercel báo: ${res.vercel.message}`, "bad");
      } else {
        toast(`Đã lưu ${res.domain} — hãy trỏ DNS theo bảng hướng dẫn bên dưới`);
      }
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setAdding(false);
    }
  }

  async function handleCheck(domain: string) {
    setChecking(domain);
    try {
      const res = await api<DnsCheckResult>("/api/admin/shared-domains", {
        method: "PATCH",
        json: { domain },
      });
      setChecks((prev) => ({ ...prev, [domain]: res }));
      if (res.dns.routeOk && res.vercel.ok && res.platform?.verified !== false) {
        toast(`🎉 ${domain} đã trỏ DNS & gắn Vercel thành công!`);
      } else if (!res.vercel.ok && res.vercel.message && res.vercel.message !== "manual") {
        toast(res.vercel.message, "bad");
      } else if (!res.dns.routeOk) {
        toast(`Chưa thấy bản ghi DNS cho ${domain} — hãy kiểm tra lại cấu hình DNS`, "bad");
      } else {
        toast(`Đã kiểm tra ${domain} — xem chi tiết trạng thái bên dưới`);
      }
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setChecking(null);
    }
  }

  async function handleRemove(domain: string) {
    if (!confirm(`Xoá tên miền dùng chung "${domain}" khỏi hệ thống?`)) return;
    setRemoving(domain);
    try {
      const res = await api<{ domains: string[] }>("/api/admin/shared-domains", {
        method: "DELETE",
        json: { domain },
      });
      onSync(res.domains);
      toast(`Đã xoá ${domain}`);
    } catch (err) {
      toast((err as Error).message, "bad");
    } finally {
      setRemoving(null);
    }
  }

  const copy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    toast("Đã sao chép");
  };

  return (
    <section className="space-y-3 rounded-2xl border border-line bg-white p-5 shadow-soft">
      <div>
        <h3 className="text-sm font-semibold text-ink">Tên miền dùng chung cho người dùng miễn phí</h3>
        <p className="mt-0.5 text-xs text-ink-3">
          Thêm tên miền đẹp bạn đã mua (VD: <code className="rounded bg-stone-100 px-1">ftel.club</code>,{" "}
          <code className="rounded bg-stone-100 px-1">frame.fpt.one</code>). Lưu ngay lập tức & tự động gắn vào
          Vercel — người dùng miễn phí sẽ được chọn dùng trong tab <b>Chia sẻ</b> của mỗi chiến dịch.
        </p>
      </div>

      <form onSubmit={handleAdd} className="flex gap-2">
        <Input
          className="h-10 flex-1 font-mono text-xs"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Nhập tên miền, VD: ftel.club"
          maxLength={120}
        />
        <Button type="submit" size="sm" className="h-10 shrink-0 px-4" loading={adding} disabled={!input.trim()}>
          <Plus className="size-4" /> Thêm & lưu
        </Button>
      </form>

      {domains.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line bg-stone-50/60 px-4 py-3 text-xs text-ink-3">
          Chưa có tên miền dùng chung nào. Nhập tên miền ở ô trên rồi bấm <b>Thêm & lưu</b>.
        </div>
      ) : (
        <div className="space-y-2.5">
          {domains.map((d) => {
            const st = checks[d];
            const rec = dnsRecordFor(d, st?.target, st?.apexA);
            return (
              <div key={d} className="rounded-xl border border-line bg-stone-50/70 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Globe className="size-4 shrink-0 text-ink-3" />
                  <a
                    href={`https://${d}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 font-mono text-xs font-semibold text-ink hover:underline"
                  >
                    {d}
                    <ExternalLink className="size-3 opacity-50" />
                  </a>
                  {st &&
                    (st.dns.routeOk && st.vercel.ok && st.platform?.verified !== false ? (
                      <Badge tone="ok">● Hoạt động</Badge>
                    ) : st.dns.routeOk ? (
                      <Badge tone="warn">DNS OK · Chờ Vercel</Badge>
                    ) : (
                      <Badge tone="warn">Chờ trỏ DNS</Badge>
                    ))}
                  <div className="ml-auto flex items-center gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="h-7 px-2.5 text-xs"
                      loading={checking === d}
                      onClick={() => handleCheck(d)}
                    >
                      <RefreshCw className="size-3" /> Kiểm tra & gắn
                    </Button>
                    <button
                      type="button"
                      disabled={removing === d}
                      onClick={() => handleRemove(d)}
                      className="rounded-lg p-1.5 text-ink-3 transition hover:bg-red-50 hover:text-bad disabled:opacity-40"
                      title="Xoá tên miền"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                </div>

                <div className="mt-2 rounded-lg border border-line bg-white px-2.5 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-ink-3">
                      Trỏ bản ghi <b className="text-ink">{rec.type}</b> · Host:{" "}
                      <code className="rounded bg-stone-100 px-1 text-ink">{rec.name}</code> →{" "}
                      <code className="rounded bg-stone-100 px-1 font-semibold text-ink">{rec.value}</code>
                    </span>
                    <button
                      type="button"
                      onClick={() => copy(rec.value)}
                      className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                    >
                      <Copy className="size-3" /> Chép giá trị
                    </button>
                  </div>
                  {st && (
                    <div className="mt-1.5 space-y-1 text-[11px]">
                      <div className="flex items-start gap-1.5">
                        {st.dns.routeOk && st.vercel.ok && st.platform?.verified !== false ? (
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-ok" />
                        ) : (
                          <XCircle className="mt-0.5 size-3.5 shrink-0 text-amber-600" />
                        )}
                        <span className="text-ink-2">
                          {!st.dns.routeOk
                            ? "Chưa nhận thấy bản ghi DNS. Sau khi trỏ, đợi 5–15 phút rồi bấm Kiểm tra & gắn."
                            : !st.vercel.ok
                              ? st.vercel.message && st.vercel.message !== "manual"
                                ? st.vercel.message
                                : "DNS đã trỏ đúng. Hãy cấu hình Kết nối tự động Vercel ngay bên dưới để hệ thống tự gắn & cấp HTTPS mà không cần vào Vercel."
                              : st.platform?.verified === false
                                ? "Tên miền đã gắn vào Vercel nhưng đang chờ xác minh TXT (_vercel) để cấp HTTPS."
                                : "DNS đã trỏ đúng & đã xác minh trên Vercel."}
                        </span>
                      </div>
                      {st.platform?.challenges && st.platform.challenges.length > 0 && (
                        <div className="rounded-md bg-amber-50 p-2 text-[11px] text-amber-900">
                          <div className="font-semibold">Bản ghi xác minh Vercel yêu cầu:</div>
                          {st.platform.challenges.map((ch, idx) => (
                            <div key={idx} className="mt-1 flex flex-wrap items-center justify-between gap-2 font-mono">
                              <span>
                                {ch.type} · {ch.domain} → {ch.value}
                              </span>
                              <button type="button" onClick={() => copy(ch.value)} className="text-brand hover:underline">
                                Chép
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Collapsible in-app Vercel auto-attach configuration */}
      <div className="rounded-xl border border-line bg-canvas/60">
        <button
          type="button"
          onClick={() => setVcOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-medium text-ink"
        >
          <span className="flex items-center gap-2">
            <Link2 className="size-3.5 text-brand" />
            <span>Kết nối tự động gắn tên miền (Vercel API)</span>
            {vcInfo?.configured ? (
              <Badge tone="ok">Đã kết nối</Badge>
            ) : (
              <Badge tone="warn">Chưa cấu hình</Badge>
            )}
          </span>
          <ChevronDown className={`size-4 text-ink-3 transition ${vcOpen ? "rotate-180" : ""}`} />
        </button>

        {vcOpen && (
          <form onSubmit={saveVercel} className="space-y-2.5 border-t border-line p-3.5">
            <p className="text-[11px] text-ink-3">
              Chỉ cần nhập <b>1 lần duy nhất</b> để cả Tên miền dùng chung và Tên miền riêng của khách đều tự gắn
              vào đúng Project Vercel & cấp HTTPS tự động ngay trên ứng dụng — không cần mở Vercel mỗi lần thêm tên miền.
            </p>
            <Field
              label="Vercel API Token"
              hint={
                vcInfo?.tokenHint
                  ? `Đã lưu (${vcInfo.tokenHint}) — bỏ trống nếu giữ nguyên. Tạo tại vercel.com/account/tokens`
                  : "Tạo tại vercel.com/account/tokens"
              }
            >
              <Input
                type="password"
                autoComplete="new-password"
                className="h-9 font-mono text-xs"
                value={vcToken}
                onChange={(e) => setVcToken(e.target.value)}
                placeholder={vcInfo?.tokenHint ? "•••••••• (đã lưu)" : "Dán Vercel Token..."}
              />
            </Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Vercel Project ID" hint="Project Settings → General">
                <Input
                  className="h-9 font-mono text-xs"
                  value={vcProjectId}
                  onChange={(e) => setVcProjectId(e.target.value)}
                  placeholder="prj_xxxxxxxxxxxx"
                />
              </Field>
              <Field label="Team ID (tuỳ chọn)" hint="Nếu dùng tài khoản Team">
                <Input
                  className="h-9 font-mono text-xs"
                  value={vcTeamId}
                  onChange={(e) => setVcTeamId(e.target.value)}
                  placeholder="team_xxxxxxxx"
                />
              </Field>
            </div>
            {vcStatus && (
              <div
                className={`rounded-lg px-3 py-2 text-[11px] ${
                  vcStatus.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"
                }`}
              >
                {vcStatus.text}
              </div>
            )}
            <Button type="submit" size="sm" loading={vcSaving} disabled={!vcProjectId.trim()}>
              <Save className="size-3.5" /> Lưu & kiểm tra kết nối Vercel
            </Button>
          </form>
        )}
      </div>
    </section>
  );
}
