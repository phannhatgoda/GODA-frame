import { Badge } from "./ui";

export function statusBadge(s: string) {
  if (s === "published") return <Badge tone="ok">● Đang chạy</Badge>;
  if (s === "archived") return <Badge>Đã lưu trữ</Badge>;
  if (s === "deleted") return <Badge tone="bad">Đã xoá (Admin)</Badge>;
  return <Badge tone="warn">Bản nháp</Badge>;
}
