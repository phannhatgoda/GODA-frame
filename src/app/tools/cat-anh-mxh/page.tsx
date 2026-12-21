import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { SocialResizeTool } from "@/components/tools/SocialResizeTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Cắt ảnh chuẩn kích thước Facebook, Zalo, Story 9:16 + AI căn mặt",
  description: "Cắt và đổi kích thước ảnh chuẩn Avatar 1:1, Ảnh bìa Facebook, Story/TikTok 9:16, Bài đăng 4:5 và Thumbnail OG 1200×630 tích hợp AI tự căn khuôn mặt miễn phí.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="cat-anh-mxh" brand={site.brand} seoTitle={metadata.title} seoDesc={metadata.description}>
      <SocialResizeTool />
    </ToolsChrome>
  );
}
