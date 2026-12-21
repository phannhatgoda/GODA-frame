import { PageHeader } from "@/components/Shell";
import { NewCampaign } from "@/components/NewCampaign";
import { requireUser } from "@/lib/auth";
import { getStarterTemplates } from "@/lib/starterTemplates";

export const metadata = { title: "Tạo chiến dịch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ starter?: string }> }) {
  const [u, sp, starters] = await Promise.all([requireUser(), searchParams, getStarterTemplates()]);
  return (
    <>
      <PageHeader
        title="Tạo chiến dịch mới"
        desc="Chọn mẫu thiết kế sẵn hoặc tải file của bạn lên — mọi chữ, màu và bố cục đều tuỳ biến được ngay trong Studio."
      />
      <NewCampaign
        canInvite={u.perms.invitation}
        premium={u.perms.premiumTemplates}
        canAiCreator={u.perms.aiCreator}
        starters={starters}
        initialStarterId={sp.starter}
      />
    </>
  );
}
