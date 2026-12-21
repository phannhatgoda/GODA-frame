import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { CompressImageTool } from "@/components/tools/CompressImageTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Nén ảnh & chuyển đổi PNG/JPG sang WebP hàng loạt miễn phí",
  description: "Giảm tới 80% dung lượng ảnh hàng loạt (tối đa 30 ảnh/lần), xuất WebP/JPG/PNG và tải trọn bộ .zip ngay trên trình duyệt — không gửi ảnh lên server.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="nen-anh" brand={site.brand} seoTitle={metadata.title} seoDesc={metadata.description}>
      <CompressImageTool />
    </ToolsChrome>
  );
}
