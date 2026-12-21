import { PageHeader } from "@/components/Shell";
import { PlansManager } from "@/components/admin/PlansManager";
import { UpgradeConfigCard } from "@/components/admin/UpgradeConfigCard";
import { SystemMailCard } from "@/components/admin/SystemMailCard";
import { requireAdmin } from "@/lib/auth";
import { all } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { getSite } from "@/lib/site";
import { getSystemMailPublic } from "@/lib/mailer";

export const metadata = { title: "Gói dịch vụ" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireAdmin();
  const [plans, counts, site, sysMail] = await Promise.all([
    getPlans(true),
    all<{ plan: string; n: number }>("SELECT plan, COUNT(*) AS n FROM users WHERE role='user' GROUP BY plan"),
    getSite(true),
    getSystemMailPublic(),
  ]);
  const m = new Map(counts.map((c) => [c.plan, Number(c.n)]));
  return (
    <>
      <PageHeader title="Gói dịch vụ" desc={me.role === "superadmin" ? "Tự tạo gói và tick chọn chức năng. Thay đổi áp dụng ngay cho mọi người dùng thuộc gói." : "Chỉ Super Admin được chỉnh sửa gói."} />
      <UpgradeConfigCard initial={site.upgrade} canEdit={me.role === "superadmin"} />
      <SystemMailCard initial={sysMail} canEdit={me.role === "superadmin"} />
      <PlansManager plans={plans.map((p) => ({ ...p, users: m.get(p.id) || 0 }))} canEdit={me.role === "superadmin"} />
    </>
  );
}
