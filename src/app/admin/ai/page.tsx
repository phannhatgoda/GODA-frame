import { PageHeader } from "@/components/Shell";
import { AiKeysManager } from "@/components/admin/AiKeysManager";
import { requireAdmin } from "@/lib/auth";
import { all } from "@/lib/db";
import { listAiKeysPublic } from "@/lib/aiKeys";

export const metadata = { title: "Quản trị · Khoá AI" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const admin = await requireAdmin();
  const [items, users] = await Promise.all([
    listAiKeysPublic(),
    all<{ id: string; name: string; email: string; role: string }>(
      "SELECT id, name, email, role FROM users ORDER BY created_at DESC LIMIT 200",
    ),
  ]);
  const envProviders = [
    process.env.GEMINI_API_KEY && "GEMINI_API_KEY",
    process.env.GROQ_API_KEY && "GROQ_API_KEY",
    process.env.HF_TOKEN && "HF_TOKEN",
    process.env.ANTHROPIC_API_KEY && "ANTHROPIC_API_KEY",
  ].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        title="Khoá AI & Phân quyền"
        desc="Quản lý khoá Gemini, Groq, OpenRouter, Hugging Face, Claude dùng chung toàn hệ thống hoặc cấp riêng cho từng người dùng — người dùng không cần tự cấu hình."
      />
      <AiKeysManager initial={items} users={users} envProviders={envProviders} canEdit={admin.role === "superadmin"} />
    </>
  );
}
