import { PageHeader } from "@/components/Shell";
import { UsersTable } from "@/components/admin/UsersTable";
import { requireAdmin } from "@/lib/auth";
import { all } from "@/lib/db";
import { getPlans } from "@/lib/plans";
import { getAccess } from "@/lib/site";
import { getTurnstilePublic } from "@/lib/turnstile";
import { SignupToggle } from "@/components/admin/SignupToggle";
import { TurnstileCard } from "@/components/admin/TurnstileCard";

export const metadata = { title: "Người dùng" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const me = await requireAdmin();
  const [plans, access, turnstile] = await Promise.all([getPlans(true), getAccess(true), getTurnstilePublic(true)]);
  const users = await all<{
    id: string;
    email: string;
    name: string;
    org_name: string | null;
    role: string;
    status: string;
    plan: string;
    plan_expires_at: number | null;
    plan_is_trial: boolean;
    fallback_plan: string | null;
    features: string;
    created_at: number;
    last_login_at: number | null;
    camps: number;
    downloads: number;
    storage: number;
  }>(
    `SELECT u.id, u.email, u.name, u.org_name, u.role, u.status, u.plan, u.plan_expires_at, u.plan_is_trial, u.fallback_plan, u.features, u.created_at, u.last_login_at,
      (SELECT COUNT(*) FROM campaigns c WHERE c.owner_id = u.id) AS camps,
      (SELECT COUNT(*) FROM events e JOIN campaigns c ON c.id = e.campaign_id WHERE c.owner_id = u.id AND e.type='download') AS downloads,
      (SELECT COALESCE(SUM(size),0) FROM assets a WHERE a.owner_id = u.id) AS storage
     FROM users u ORDER BY CASE WHEN u.status = 'pending' THEN 0 ELSE 1 END, u.created_at DESC`,
  );
  const planLites = plans.map((p) => ({ id: p.id, name: p.name, features: p.features, is_default: p.is_default }));
  return (
    <>
      <PageHeader title="Người dùng & phân quyền" desc={`${users.length} tài khoản · Duyệt đăng ký, dùng thử, phân gói & khoá tài khoản`} />
      <SignupToggle initial={access} plans={planLites} canEdit={me.role === "superadmin"} />
      <TurnstileCard initial={turnstile} canEdit={me.role === "superadmin"} />
      <UsersTable
        users={users.map((u) => ({
          ...u,
          plan_expires_at: u.plan_expires_at ? Number(u.plan_expires_at) : null,
          plan_is_trial: Boolean(u.plan_is_trial),
          fallback_plan: u.fallback_plan || "free",
          camps: Number(u.camps),
          downloads: Number(u.downloads),
          storage: Number(u.storage),
          created_at: Number(u.created_at),
          last_login_at: u.last_login_at ? Number(u.last_login_at) : null,
        }))}
        me={{ id: me.id, role: me.role }}
        plans={planLites}
      />
    </>
  );
}
