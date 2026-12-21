import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Crown, Lock, PenLine } from "lucide-react";
import { requireUser, isAdmin } from "@/lib/auth";
import { getCampaignById } from "@/lib/campaigns";
import { getAutomation, listGuests } from "@/lib/guests";
import { getCampaignMailPublic, getSystemMailPublic } from "@/lib/mailer";
import { appUrl } from "@/lib/url";
import { GuestsAutomationStudio } from "@/components/guests/GuestsAutomationStudio";

export const metadata = { title: "Khách mời & Tự động hoá" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requireUser();
  const c = await getCampaignById((await params).id);
  if (!c || (c.owner_id !== u.id && !isAdmin(u))) notFound();

  const allowed = u.perms.batchAutomation || isAdmin(u);
  if (!allowed) {
    return (
      <div className="mx-auto max-w-xl py-10">
        <Link href={`/dashboard/c/${c.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-ink-3 hover:text-ink">
          <ArrowLeft className="size-4" /> Quay lại chỉnh sửa chiến dịch
        </Link>
        <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
          <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-amber-50 text-amber-700">
            <Crown className="size-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-ink">Tính năng Tự động tạo & gửi thiệp hàng loạt</h1>
          <p className="mt-2 text-sm text-ink-3">
            Nhập danh sách từ Google Sheet/Form, AI tự ghép cột thông tin, tự động tạo thiệp hàng loạt (tải file .zip) và tự động gửi email về hộp thư từng khách mời thuộc gói nâng cao.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Link href="/#pricing" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-600">
              <Crown className="size-4" /> Nâng cấp gói ngay
            </Link>
            <Link href="/dashboard" className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas px-4 text-sm font-medium text-ink">
              <Lock className="size-4 text-ink-3" /> Quay lại Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [guests, automation, campaignMail, systemMail, origin] = await Promise.all([
    listGuests(c.id),
    getAutomation(c.id),
    getCampaignMailPublic(c.id),
    getSystemMailPublic(),
    appUrl(),
  ]);

  const { owner_id: _o, created_at: _c, updated_at: _u, ...pub } = c;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Link href={`/dashboard/c/${c.id}`} className="rounded-lg p-2 hover:bg-black/5">
            <ArrowLeft className="size-5" />
          </Link>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">Khách mời & Tự động hoá</h1>
            <p className="text-xs text-ink-3">
              Chiến dịch: <b className="text-ink">{c.title}</b> · Nhập Google Sheet / Form → AI ghép cột → Tạo thiệp hàng loạt → Tải ZIP & Tự gửi Email
            </p>
          </div>
        </div>
        <Link href={`/dashboard/c/${c.id}`} className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-white px-3 text-xs font-medium text-ink shadow-soft hover:bg-surface-2">
          <PenLine className="size-3.5" /> Chỉnh mẫu thiệp
        </Link>
      </div>

      <GuestsAutomationStudio
        campaign={pub}
        appUrl={origin}
        initialGuests={guests}
        initialAutomation={automation}
        initialCampaignMail={campaignMail}
        systemMailEnabled={systemMail.enabled}
      />
    </div>
  );
}
