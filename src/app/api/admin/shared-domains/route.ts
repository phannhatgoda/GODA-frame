import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiAdmin, handle, HttpError, ok } from "@/lib/api";
import { audit } from "@/lib/db";
import {
  APEX_A_RECORD,
  CNAME_TARGET,
  isReservedHost,
  normalizeHost,
  vercelAddDomain,
  vercelAutomation,
  vercelDomainStatus,
  vercelRemoveDomain,
} from "@/lib/domains";
import { getSite, saveSite } from "@/lib/site";

const bodySchema = z.object({
  domain: z.string().min(1, "Vui lòng nhập tên miền").max(120),
});

/** Check live A / CNAME records via DNS-over-HTTPS. */
async function checkRoutingDns(host: string) {
  const query = async (type: "A" | "CNAME"): Promise<string[]> => {
    const urls = [
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`,
      `https://dns.google/resolve?name=${encodeURIComponent(host)}&type=${type}`,
    ];
    for (const u of urls) {
      try {
        const r = await fetch(u, {
          headers: { accept: "application/dns-json" },
          cache: "no-store",
          signal: AbortSignal.timeout(5000),
        });
        if (!r.ok) continue;
        const j = (await r.json()) as { Answer?: { data: string }[] };
        return (j.Answer || []).map((a) => a.data.replace(/\.$/, "").toLowerCase());
      } catch {}
    }
    return [];
  };

  const [a, cname] = await Promise.all([query("A"), query("CNAME")]);
  const routeOk =
    cname.some((c) => c === CNAME_TARGET || c.endsWith(".vercel-dns.com")) ||
    a.includes(APEX_A_RECORD);

  return { routeOk, found: { a, cname } };
}

export const GET = handle(async () => {
  await apiAdmin();
  const site = await getSite(true);
  return ok({
    domains: site.sharedDomains || [],
    target: CNAME_TARGET,
    apexA: APEX_A_RECORD,
    automation: vercelAutomation(),
  });
});

export const POST = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") {
    throw new HttpError(403, "Chỉ Super Admin được quản lý tên miền dùng chung");
  }
  const { domain } = bodySchema.parse(await req.json());
  const host = normalizeHost(domain);
  if (!host) {
    throw new HttpError(400, "Tên miền không hợp lệ (VD: ftel.club hoặc khung.tenmien.vn)");
  }
  if (isReservedHost(host)) {
    throw new HttpError(400, "Không thể thêm tên miền mặc định của hệ thống vào danh sách dùng chung");
  }

  const site = await getSite(true);
  const current = site.sharedDomains || [];
  if (current.includes(host)) {
    throw new HttpError(409, `Tên miền ${host} đã có trong danh sách`);
  }
  if (current.length >= 20) {
    throw new HttpError(400, "Tối đa 20 tên miền dùng chung");
  }

  const nextDomains = [...current, host];
  await saveSite({ ...site, sharedDomains: nextDomains });
  await audit(a.id, "admin.shared_domain.add", host);

  // Best-effort attach to Vercel + check live DNS
  const [vercel, dns] = await Promise.all([
    vercelAddDomain(host),
    checkRoutingDns(host),
  ]);
  const platform = vercel.ok ? await vercelDomainStatus(host) : null;

  revalidatePath("/", "layout");
  revalidatePath("/admin/site");
  revalidatePath("/dashboard/domains");

  return ok({
    domain: host,
    domains: nextDomains,
    dns,
    vercel,
    platform,
    automation: vercelAutomation(),
    target: CNAME_TARGET,
    apexA: APEX_A_RECORD,
  }, 201);
});

export const PATCH = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") {
    throw new HttpError(403, "Chỉ Super Admin được kiểm tra tên miền dùng chung");
  }
  const { domain } = bodySchema.parse(await req.json());
  const host = normalizeHost(domain);
  if (!host) throw new HttpError(400, "Tên miền không hợp lệ");

  const [vercel, dns] = await Promise.all([
    vercelAddDomain(host),
    checkRoutingDns(host),
  ]);
  const platform = vercel.ok ? await vercelDomainStatus(host) : null;

  return ok({
    domain: host,
    dns,
    vercel,
    platform,
    automation: vercelAutomation(),
    target: CNAME_TARGET,
    apexA: APEX_A_RECORD,
  });
});

export const DELETE = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") {
    throw new HttpError(403, "Chỉ Super Admin được xoá tên miền dùng chung");
  }
  const { domain } = bodySchema.parse(await req.json());
  const host = domain.trim().toLowerCase();

  const site = await getSite(true);
  const nextDomains = (site.sharedDomains || []).filter((d) => d !== host);
  await saveSite({ ...site, sharedDomains: nextDomains });
  await vercelRemoveDomain(host);
  await audit(a.id, "admin.shared_domain.delete", host);

  revalidatePath("/", "layout");
  revalidatePath("/admin/site");
  revalidatePath("/dashboard/domains");

  return ok({ domains: nextDomains });
});
