import { PageHeader } from "@/components/Shell";
import { NewCampaign } from "@/components/NewCampaign";
import { requireUser } from "@/lib/auth";
import { COMMUNITY_STARTERS } from "@/lib/communityStarters";

export const metadata = { title: "Tạo chiến dịch" };

export default async function Page({ searchParams }: { searchParams: Promise<{ starter?: string }> }) {
  const [u, sp] = await Promise.all([requireUser(), searchParams]);
  const starter = sp.starter ? COMMUNITY_STARTERS.find((s) => s.id === sp.starter) : undefined;
  return (
    <>
      <PageHeader title="Tạo chiến dịch mới" desc="Ba bước đơn giản — mọi thứ đều chỉnh lại được sau." />
      <NewCampaign canInvite={u.perms.invitation} premium={u.perms.premiumTemplates} canAiCreator={u.perms.aiCreator} starter={starter} />
    </>
  );
}
