import { PageHeader } from "@/components/Shell";
import { NewCampaign } from "@/components/NewCampaign";
import { requireUser } from "@/lib/auth";
import { getStarterTemplates } from "@/lib/starterTemplates";

export const metadata = { title: "Tạo chiến dịch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ starter?: string }> }) {
  const [u, sp, starters] = await Promise.all([requireUser(), searchParams, getStarterTemplates()]);
  const starter = sp.starter ? starters.find((s) => s.id === sp.starter) : undefined;
  return (
    <>
      <PageHeader title="Tạo chiến dịch mới" desc="Ba bước đơn giản — mọi thứ đều chỉnh lại được sau." />
      <NewCampaign canInvite={u.perms.invitation} premium={u.perms.premiumTemplates} canAiCreator={u.perms.aiCreator} starter={starter} />
    </>
  );
}
