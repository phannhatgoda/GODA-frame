import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { QrTool } from "@/components/tools/QrTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Tạo mã QR miễn phí có logo — Link, Zalo, Wi-Fi (PNG 1024px)",
  description: "Tạo mã QR thương hiệu sắc nét 1024px cho đường link, số điện thoại Zalo, Wi-Fi hoặc văn bản kèm logo ở giữa, không hết hạn.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="tao-qr" brand={site.brand}>
      <QrTool />
    </ToolsChrome>
  );
}
