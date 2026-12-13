import { PageHeader } from "@/components/Shell";
import { AiKeysManager } from "@/components/admin/AiKeysManager";
import { requireAdmin } from "@/lib/auth";
import { listAiKeysPublic } from "@/lib/aiKeys";

export const metadata = { title: "Quản trị · Khoá AI" };
export const dynamic = "force-dynamic";

export default async function Page() {
  const admin = await requireAdmin();
  const items = await listAiKeysPublic();
  const envProviders = [
    process.env.GEMINI_API_KEY && "GEMINI_API_KEY",
    process.env.GROQ_API_KEY && "GROQ_API_KEY",
    process.env.HF_TOKEN && "HF_TOKEN",
    process.env.ANTHROPIC_API_KEY && "ANTHROPIC_API_KEY",
  ].filter(Boolean) as string[];

  return (
    <>
      <PageHeader
        title="Khoá AI & Ưu tiên"
        desc="Quản lý nhiều khoá Gemini, Groq, OpenRouter, Hugging Face, Claude chạy luân phiên theo thứ tự ưu tiên — không cần cấu hình trên Vercel."
      />
      <AiKeysManager initial={items} envProviders={envProviders} canEdit={admin.role === "superadmin"} />
    </>
  );
}
