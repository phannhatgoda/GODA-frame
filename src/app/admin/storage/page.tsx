import { PageHeader } from "@/components/Shell";
import { StorageManager } from "@/components/admin/StorageManager";
import { requireAdmin } from "@/lib/auth";
import { one } from "@/lib/db";
import { getR2Public } from "@/lib/r2";

export const metadata = { title: "Quản trị · Lưu trữ R2" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const admin = await requireAdmin();
  const [config, agg] = await Promise.all([
    getR2Public(),
    one<{ total_files: number; total_bytes: number; r2_files: number; pg_bytes: number }>(
      `SELECT
        COUNT(*) AS total_files,
        COALESCE(SUM(size), 0) AS total_bytes,
        COUNT(*) FILTER (WHERE OCTET_LENGTH(data) = 0) AS r2_files,
        COALESCE(SUM(OCTET_LENGTH(data)), 0) AS pg_bytes
       FROM assets`,
    ),
  ]);

  return (
    <>
      <PageHeader
        title="Lưu trữ Cloudflare R2"
        desc="Kết nối bucket Cloudflare R2 để mở rộng dung lượng ảnh không giới hạn, tránh đầy cơ sở dữ liệu Postgres."
      />
      <StorageManager
        initial={config}
        stats={{
          totalFiles: Number(agg?.total_files || 0),
          totalBytes: Number(agg?.total_bytes || 0),
          r2Files: Number(agg?.r2_files || 0),
          pgBytes: Number(agg?.pg_bytes || 0),
        }}
        canEdit={admin.role === "superadmin"}
      />
    </>
  );
}
