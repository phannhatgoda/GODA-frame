import { redirect } from "next/navigation";
import { PageHeader } from "@/components/Shell";
import { TemplatesManager } from "@/components/admin/TemplatesManager";
import { requireAdmin } from "@/lib/auth";
import { getStarterTemplates } from "@/lib/starterTemplates";

export const metadata = { title: "Kho mẫu thiết kế" };
export const dynamic = "force-dynamic";

export default async function AdminTemplatesPage() {
  const u = await requireAdmin();
  if (u.role !== "superadmin") redirect("/admin");
  const items = await getStarterTemplates({ fresh: true, includeHidden: true });
  return (
    <>
      <PageHeader title="Kho mẫu thiết kế" desc="Tải lên file PNG thiết kế chuẩn từ Photoshop / Canva để người dùng chọn dùng ngay" />
      <TemplatesManager initial={items} />
    </>
  );
}
