import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { UtmBuilderTool } from "@/components/tools/UtmBuilderTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Tạo Link UTM & Mã QR đo lường chiến dịch (Facebook, Zalo, Email)",
  description: "Công cụ tạo đường dẫn tracking UTM tiếng Việt kèm mã QR miễn phí giúp đo lường hiệu quả từng kênh truyền thông sự kiện và marketing.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="tao-link-utm" brand={site.brand} seoTitle={metadata.title} seoDesc={metadata.description}>
      <UtmBuilderTool />
    </ToolsChrome>
  );
}
