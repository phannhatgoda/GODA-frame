import { PageHeader } from "@/components/Shell";
import { AdminCampaignsView } from "@/components/admin/AdminCampaignsView";
import { requireAdmin } from "@/lib/auth";
import { all } from "@/lib/db";
import { listCampaigns } from "@/lib/campaigns";
import { getStats } from "@/lib/stats";

export const metadata = { title: "Tất cả chiến dịch" };

export default async function Page() {
  await requireAdmin();
  const [campaigns, owners] = await Promise.all([listCampaigns(null), all<{ id: string; name: string }>("SELECT id, name FROM users")]);
  const s = await getStats(null, 1);
  const names = new Map(owners.map((o) => [o.id, o.name]));
  const items = campaigns.map((c) => ({
    id: c.id,
    slug: c.slug,
    title: c.title,
    type: c.type,
    status: c.status,
    owner: names.get(c.owner_id) || "—",
    views: s.perCampaign[c.id]?.view || 0,
    downloads: s.perCampaign[c.id]?.download || 0,
    theme: { background: c.theme.background, primary: c.theme.primary },
    config: { frameUrl: c.config.frameUrl, width: c.config.width, height: c.config.height },
  }));

  return (
    <>
      <PageHeader
        title="Tất cả chiến dịch"
        desc={`${campaigns.length} chiến dịch trên toàn hệ thống · Chiến dịch người dùng xoá sẽ nằm ở mục Đã xoá để Admin lưu trữ, khôi phục hoặc xoá vĩnh viễn.`}
      />
      <AdminCampaignsView items={items} />
    </>
  );
}
