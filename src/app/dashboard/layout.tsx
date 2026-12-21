import { Shell, type NavItem, type ShellPlanInfo } from "@/components/Shell";
import { requireUser } from "@/lib/auth";
import { one } from "@/lib/db";
import { effectivePlanId, getPlans, isPlanExpired } from "@/lib/plans";
import { getSite, getUserSite } from "@/lib/site";
import { brandVars } from "@/lib/portal";
import { SiteProvider } from "@/components/ui";

const nav: NavItem[] = [
  { href: "/dashboard", label: "Tổng quan", icon: "grid", exact: true },
  { href: "/dashboard/new", label: "Tạo mới", icon: "plus" },
  { href: "/dashboard/domains", label: "Tên miền", icon: "globe" },
  { href: "/dashboard/integrations", label: "Tích hợp", icon: "code" },
  { href: "/dashboard/brand", label: "Thương hiệu", icon: "palette" },
  { href: "/dashboard/account", label: "Tài khoản", icon: "user" },
];

export default async function Layout({ children }: { children: React.ReactNode }) {
  const u = await requireUser();
  const [plans, site, usedRow] = await Promise.all([
    getPlans(),
    getSite(),
    one<{ c: number }>("SELECT COUNT(*) AS c FROM campaigns WHERE owner_id = ? AND status <> 'deleted'", [u.id]),
  ]);
  const activePlanId = effectivePlanId(u);
  const expired = isPlanExpired(u);
  const curPlan = plans.find((p) => p.id === activePlanId);
  const planInfo: ShellPlanInfo = {
    currentId: activePlanId,
    currentName: curPlan?.name || (u.role !== "user" ? "Quản trị viên" : activePlanId.toUpperCase()),
    usedCampaigns: Number(usedRow?.c || 0),
    maxCampaigns: u.perms.maxCampaigns,
    expiresAt: u.plan_expires_at ? Number(u.plan_expires_at) : null,
    isTrial: Boolean(u.plan_is_trial) && !expired,
    isExpired: expired,
    plans: plans.map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      description: p.description,
      maxCampaigns: p.features.maxCampaigns,
      maxStorageMB: p.features.maxStorageMB,
      invitation: p.features.invitation,
      customDomain: p.features.customDomain,
      whiteLabel: p.features.whiteLabel,
      removeBranding: p.features.removeBranding,
    })),
    upgrade: site.upgrade,
  };

  const shell = (
    <Shell nav={nav} user={{ name: u.name, email: u.email, role: u.role }} area="user" planInfo={planInfo}>
      {children}
    </Shell>
  );
  // white-label: the customer's dashboard wears their own logo & colours
  const brand = u.perms.whiteLabel && u.role === "user" ? await getUserSite(u.id) : null;
  if (!brand) return shell;
  return (
    <div style={brandVars(brand)}>
      <SiteProvider value={{ name: brand.brand.name, logoUrl: brand.brand.logoUrl, slogan: brand.brand.slogan, showNameWithLogo: brand.brand.showNameWithLogo }}>{shell}</SiteProvider>
    </div>
  );
}
