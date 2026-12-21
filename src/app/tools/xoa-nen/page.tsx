import { ToolsChrome } from "@/components/tools/ToolsChrome";
import { RemoveBgTool } from "@/components/tools/RemoveBgTool";
import { getSite } from "@/lib/site";

export const metadata = {
  title: "Xoá phông nền ảnh AI online miễn phí — Không watermark",
  description: "Tách nền ảnh chân dung, thay nền màu hoặc làm mờ hậu cảnh bằng AI ngay trên trình duyệt. Bảo mật tuyệt đối, tải PNG chất lượng gốc.",
};

export default async function Page() {
  const site = await getSite();
  return (
    <ToolsChrome active="xoa-nen" brand={site.brand}>
      <RemoveBgTool />
    </ToolsChrome>
  );
}
