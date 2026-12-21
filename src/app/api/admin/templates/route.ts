import { revalidatePath } from "next/cache";
import { apiAdmin, handle, HttpError, ok } from "@/lib/api";
import { audit } from "@/lib/db";
import { getStarterTemplates, saveStarterTemplates, starterListSchema } from "@/lib/starterTemplates";

export const GET = handle(async () => {
  await apiAdmin();
  return ok({ items: await getStarterTemplates({ fresh: true, includeHidden: true }) });
});

export const PUT = handle(async (req: Request) => {
  const a = await apiAdmin();
  if (a.role !== "superadmin") {
    throw new HttpError(403, "Chỉ Super Admin được quản lý kho mẫu thiết kế hệ thống");
  }
  const body = (await req.json()) as { items?: unknown };
  const list = starterListSchema.parse(body.items ?? []);
  const saved = await saveStarterTemplates(list);
  await audit(a.id, "admin.templates.update", undefined, { count: saved.length });

  revalidatePath("/", "layout");
  revalidatePath("/community");
  revalidatePath("/dashboard/new");
  revalidatePath("/admin/templates");

  return ok({ items: saved });
});
