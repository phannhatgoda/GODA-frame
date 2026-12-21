import { all, one } from "@/lib/db";
import { apiAdmin, handle, ok } from "@/lib/api";

export const dynamic = "force-dynamic";

export const GET = handle(async () => {
  await apiAdmin();
  const [countRow, latestRows] = await Promise.all([
    one<{ c: number }>("SELECT COUNT(*) AS c FROM users WHERE status = 'pending'"),
    all<{ id: string; name: string; email: string; org_name: string | null; created_at: number }>(
      "SELECT id, name, email, org_name, created_at FROM users WHERE status = 'pending' ORDER BY created_at DESC LIMIT 3",
    ),
  ]);
  return ok({
    pendingCount: Number(countRow?.c || 0),
    latestPending: latestRows.map((r) => ({ ...r, created_at: Number(r.created_at) })),
  });
});
