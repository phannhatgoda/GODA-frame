import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { HolePunchTool } from "@/components/tools/HolePunchTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Đục lỗ khung PNG trong suốt miễn phí — Chuyển JPG thành Frame Avatar",
  description: "Đục lỗ tròn, bo góc hoặc vuông trong suốt từ ảnh JPG/PNG ngay trên trình duyệt để làm khung ảnh avatar sự kiện sắc nét.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="duc-lo-khung" brand={site.brand}>
      <HolePunchTool />
    </ToolsChrome>
  );
}
