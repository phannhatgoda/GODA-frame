import "server-only";
import crypto from "crypto";
import nodemailer from "nodemailer";
import { one, run } from "./db";

export type MailProvider = "smtp" | "resend";

export interface MailConfigStored {
  enabled: boolean;
  provider: MailProvider;
  fromName: string;
  fromEmail: string;
  // SMTP
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  smtpPassEnc: string;
  smtpPassHint: string;
  // Resend
  resendKeyEnc: string;
  resendKeyHint: string;
}

export interface MailConfigPublic {
  enabled: boolean;
  provider: MailProvider;
  fromName: string;
  fromEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpSecure: boolean;
  smtpUser: string;
  hasSmtpPass: boolean;
  smtpPassHint: string;
  hasResendKey: boolean;
  resendKeyHint: string;
}

const DEFAULT_MAIL: MailConfigStored = {
  enabled: false,
  provider: "smtp",
  fromName: "GODA.Frame",
  fromEmail: "",
  smtpHost: "smtp.gmail.com",
  smtpPort: 587,
  smtpSecure: false,
  smtpUser: "",
  smtpPassEnc: "",
  smtpPassHint: "",
  resendKeyEnc: "",
  resendKeyHint: "",
};

function cipherKey(): Buffer {
  const secret = process.env.AUTH_SECRET || "goda-frame-dev-fallback-secret-key-32b";
  return crypto.createHash("sha256").update(secret).digest();
}

function encryptSecret(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", cipherKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, tag, enc]).toString("base64");
}

function decryptSecret(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const decipher = crypto.createDecipheriv("aes-256-gcm", cipherKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

function makeHint(s: string): string {
  const t = s.trim();
  if (!t) return "";
  if (t.length <= 8) return "••••" + t.slice(-2);
  return `${t.slice(0, 4)}••••${t.slice(-4)}`;
}

async function readMailRaw(key: string): Promise<MailConfigStored> {
  try {
    const r = await one<{ v: string }>("SELECT v FROM settings WHERE k = ?", [key]);
    if (r) return { ...DEFAULT_MAIL, ...JSON.parse(r.v) };
  } catch {}
  return { ...DEFAULT_MAIL };
}

function toPublic(s: MailConfigStored): MailConfigPublic {
  return {
    enabled: s.enabled,
    provider: s.provider,
    fromName: s.fromName,
    fromEmail: s.fromEmail,
    smtpHost: s.smtpHost,
    smtpPort: s.smtpPort,
    smtpSecure: s.smtpSecure,
    smtpUser: s.smtpUser,
    hasSmtpPass: Boolean(s.smtpPassEnc),
    smtpPassHint: s.smtpPassHint,
    hasResendKey: Boolean(s.resendKeyEnc),
    resendKeyHint: s.resendKeyHint,
  };
}

export async function getSystemMailPublic(): Promise<MailConfigPublic> {
  return toPublic(await readMailRaw("mail_system"));
}

export async function getCampaignMailPublic(campaignId: string): Promise<MailConfigPublic> {
  return toPublic(await readMailRaw(`mail_camp:${campaignId}`));
}

export async function saveMailConfig(
  scopeKey: string,
  input: {
    enabled: boolean;
    provider: MailProvider;
    fromName: string;
    fromEmail: string;
    smtpHost?: string;
    smtpPort?: number;
    smtpSecure?: boolean;
    smtpUser?: string;
    smtpPass?: string;
    resendKey?: string;
  },
): Promise<MailConfigPublic> {
  const cur = await readMailRaw(scopeKey);
  const newPass = input.smtpPass?.trim();
  const newResend = input.resendKey?.trim();
  const next: MailConfigStored = {
    enabled: input.enabled,
    provider: input.provider,
    fromName: input.fromName.trim() || "GODA.Frame",
    fromEmail: input.fromEmail.trim(),
    smtpHost: (input.smtpHost ?? cur.smtpHost).trim() || "smtp.gmail.com",
    smtpPort: Number(input.smtpPort ?? cur.smtpPort) || 587,
    smtpSecure: Boolean(input.smtpSecure ?? cur.smtpSecure),
    smtpUser: (input.smtpUser ?? cur.smtpUser).trim(),
    smtpPassEnc: newPass ? encryptSecret(newPass) : cur.smtpPassEnc,
    smtpPassHint: newPass ? makeHint(newPass) : cur.smtpPassHint,
    resendKeyEnc: newResend ? encryptSecret(newResend) : cur.resendKeyEnc,
    resendKeyHint: newResend ? makeHint(newResend) : cur.resendKeyHint,
  };
  await run(
    "INSERT INTO settings (k, v, updated_at) VALUES (?, ?, ?) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = EXCLUDED.updated_at",
    [scopeKey, JSON.stringify(next), Date.now()],
  );
  return toPublic(next);
}

/** Resolves effective mail config for a campaign: campaign's own config first, else system-wide mail config. */
async function resolveMailRuntime(campaignId: string, useSystemMail: boolean): Promise<MailConfigStored | null> {
  if (!useSystemMail) {
    const camp = await readMailRaw(`mail_camp:${campaignId}`);
    if (camp.enabled) return camp;
  }
  const sys = await readMailRaw("mail_system");
  if (sys.enabled) return sys;
  return null;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function renderTemplate(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k) => vars[k] ?? "");
}

export async function sendMailRaw(
  cfg: MailConfigStored,
  opts: {
    to: string;
    subject: string;
    html: string;
    text: string;
    attachment?: { filename: string; content: Buffer; contentType: string };
  },
) {
  const from = cfg.fromEmail ? `"${cfg.fromName.replace(/"/g, "")}" <${cfg.fromEmail}>` : cfg.smtpUser;
  if (!from) throw new Error("Chưa cấu hình địa chỉ Email người gửi (From Email)");

  if (cfg.provider === "resend") {
    if (!cfg.resendKeyEnc) throw new Error("Chưa cấu hình Resend API Key");
    const apiKey = decryptSecret(cfg.resendKeyEnc);
    const payload: Record<string, unknown> = {
      from,
      to: [opts.to],
      subject: opts.subject,
      html: opts.html,
      text: opts.text,
    };
    if (opts.attachment) {
      payload.attachments = [
        {
          filename: opts.attachment.filename,
          content: opts.attachment.content.toString("base64"),
        },
      ];
    }
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`Resend lỗi (${res.status}): ${txt.slice(0, 140)}`);
    }
    return;
  }

  // SMTP via nodemailer
  if (!cfg.smtpHost || !cfg.smtpUser || !cfg.smtpPassEnc) {
    throw new Error("Thiếu thông tin SMTP (Host, Email tài khoản hoặc Mật khẩu ứng dụng)");
  }
  const pass = decryptSecret(cfg.smtpPassEnc);
  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort || 587,
    secure: cfg.smtpSecure || cfg.smtpPort === 465,
    auth: { user: cfg.smtpUser, pass },
    connectionTimeout: 12_000,
    greetingTimeout: 10_000,
  });
  await transporter.sendMail({
    from,
    to: opts.to,
    subject: opts.subject,
    text: opts.text,
    html: opts.html,
    attachments: opts.attachment
      ? [
          {
            filename: opts.attachment.filename,
            content: opts.attachment.content,
            contentType: opts.attachment.contentType,
          },
        ]
      : undefined,
  });
}

export async function sendGuestCardEmail(opts: {
  campaignId: string;
  useSystemMail: boolean;
  to: string;
  guestName: string;
  campaignTitle: string;
  cardUrl: string;
  selfEditUrl: string;
  subjectTemplate: string;
  bodyTemplate: string;
  cardBuffer?: Buffer;
  cardMime?: string;
}) {
  const cfg = await resolveMailRuntime(opts.campaignId, opts.useSystemMail);
  if (!cfg) {
    throw new Error("Chưa bật hoặc chưa cấu hình tài khoản gửi Email (SMTP / Resend)");
  }

  const vars: Record<string, string> = {
    name: opts.guestName || "Quý khách",
    campaign_title: opts.campaignTitle,
    card_url: opts.cardUrl,
    self_edit_url: opts.selfEditUrl,
  };

  const subject = renderTemplate(opts.subjectTemplate || "Thiệp mời {{campaign_title}} dành riêng cho {{name}}", vars);
  const bodyText = renderTemplate(
    opts.bodyTemplate ||
      "Xin chào {{name}},\n\nCảm ơn bạn đã đăng ký tham dự {{campaign_title}}. Thiệp mời cá nhân hoá của bạn đã sẵn sàng!\n\nTải thiệp của bạn tại: {{card_url}}",
    vars,
  );

  const safeBodyHtml = escapeHtml(bodyText).replace(/\n/g, "<br/>");
  const isAbsCard = /^https?:\/\//i.test(opts.cardUrl);
  const html = `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;padding:24px;background:#f7f6f3;color:#171717;">
    <div style="background:#ffffff;border-radius:16px;padding:28px;border:1px solid #e7e4de;">
      <div style="font-size:12px;font-weight:700;color:#b45309;letter-spacing:0.06em;text-transform:uppercase;">${escapeHtml(opts.campaignTitle)}</div>
      <div style="margin-top:14px;font-size:15px;line-height:1.65;color:#292524;">${safeBodyHtml}</div>
      ${
        isAbsCard
          ? `<div style="margin:22px 0;text-align:center;">
               <img src="${escapeHtml(opts.cardUrl)}" alt="${escapeHtml(opts.guestName)}" style="max-width:100%;border-radius:14px;border:1px solid #e7e4de;" />
             </div>`
          : ""
      }
      <div style="margin-top:22px;text-align:center;">
        ${
          isAbsCard
            ? `<a href="${escapeHtml(opts.cardUrl)}" style="display:inline-block;background:#171717;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:10px;font-weight:600;font-size:14px;margin-right:8px;">Tải thiệp chất lượng cao</a>`
            : ""
        }
        <a href="${escapeHtml(opts.selfEditUrl)}" style="display:inline-block;background:#f5f5f4;color:#171717;text-decoration:none;padding:12px 18px;border-radius:10px;font-weight:600;font-size:13px;border:1px solid #e7e4de;">Tự chỉnh lại ảnh</a>
      </div>
    </div>
  </div>`;

  const ext = opts.cardMime === "image/jpeg" ? "jpg" : "png";
  const safeFile = (opts.guestName || "thiep-moi").replace(/[^\w\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 48) || "thiep-moi";

  await sendMailRaw(cfg, {
    to: opts.to,
    subject,
    text: bodyText,
    html,
    attachment: opts.cardBuffer
      ? { filename: `${safeFile}.${ext}`, content: opts.cardBuffer, contentType: opts.cardMime || "image/png" }
      : undefined,
  });
}

export async function sendTestMail(scopeKey: string, to: string) {
  const cfg = await readMailRaw(scopeKey);
  await sendMailRaw(cfg, {
    to,
    subject: "[GODA.Frame] Kiểm tra kết nối gửi Email tự động thành công",
    text: "Xin chúc mừng! Cấu hình gửi email tự động trên GODA.Frame đã hoạt động chính xác.",
    html: `<div style="font-family:Arial,sans-serif;padding:20px;"><h3>Kết nối gửi Email thành công!</h3><p>Hệ thống GODA.Frame đã sẵn sàng tự động gửi thiệp mời về hộp thư khách hàng của bạn.</p></div>`,
  });
}
