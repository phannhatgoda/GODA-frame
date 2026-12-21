import { z } from "zod";
import { apiUser, handle, ok, HttpError } from "@/lib/api";
import { isAdmin } from "@/lib/auth";
import { getCampaignById } from "@/lib/campaigns";
import { googleSheetToCsvUrl, parseCsv } from "@/lib/guests";
import { aiJson } from "@/lib/ai";

const schema = z.object({
  sheetUrl: z.string().trim().max(600).optional(),
  csvText: z.string().max(2_500_000).optional(),
});

function heuristicMap(headers: string[], sampleRows: Record<string, string>[], textFields: { id: string; label: string }[]) {
  const lower = (s: string) => s.toLowerCase();
  const findBy = (re: RegExp) => headers.find((h) => re.test(lower(h))) || "";

  let emailCol = findBy(/email|e-mail|thư điện tử|mail/);
  if (!emailCol) {
    emailCol = headers.find((h) => sampleRows.some((r) => /@/.test(r[h] || ""))) || "";
  }

  let photoCol = findBy(/ảnh|avatar|chân dung|photo|picture|image|hình|portrait/);
  if (!photoCol) {
    photoCol = headers.find((h) => sampleRows.some((r) => /(drive\.google\.com|https?:\/\/.+\.(png|jpg|jpeg|webp))/i.test(r[h] || ""))) || "";
  }

  const nameCol = findBy(/họ.*tên|họ và tên|tên khách|full\s*name|name|tên/) || headers.find((h) => h !== emailCol && h !== photoCol && !/timestamp|dấu thời gian|stt/i.test(h)) || "";

  const textCols: Record<string, string> = {};
  textFields.forEach((tf, idx) => {
    const lbl = lower(tf.label);
    if (idx === 0 && /tên|name/.test(lbl) && nameCol) {
      textCols[tf.id] = nameCol;
      return;
    }
    if (/chức|vị trí|role|title|phòng|đơn vị|công ty|org|department/.test(lbl)) {
      const m = findBy(/chức|vị trí|role|title|phòng|đơn vị|công ty|org|department/);
      if (m) {
        textCols[tf.id] = m;
        return;
      }
    }
    const exact = headers.find((h) => lower(h).includes(lbl) || lbl.includes(lower(h)));
    if (exact) textCols[tf.id] = exact;
    else if (idx === 0 && nameCol) textCols[tf.id] = nameCol;
  });

  return { nameCol, emailCol, photoCol, textCols };
}

export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const user = await apiUser();
  const c = await getCampaignById((await ctx.params).id);
  if (!c) throw new HttpError(404, "Không tìm thấy chiến dịch");
  if (c.owner_id !== user.id && !isAdmin(user)) throw new HttpError(403, "Không có quyền");
  if (!user.perms.batchAutomation && !isAdmin(user)) {
    throw new HttpError(403, "Tính năng Tự động tạo & gửi thiệp thuộc gói nâng cao.");
  }

  const body = schema.parse(await req.json());
  let csv = body.csvText || "";

  if (!csv && body.sheetUrl) {
    const exportUrl = googleSheetToCsvUrl(body.sheetUrl);
    if (!exportUrl) throw new HttpError(400, "Link Google Sheet không hợp lệ (phải có dạng docs.google.com/spreadsheets/d/...)");
    const res = await fetch(exportUrl, { redirect: "follow", signal: AbortSignal.timeout(15_000) });
    if (!res.ok) {
      throw new HttpError(400, "Không đọc được Google Sheet — hãy bật chia sẻ 'Bất kỳ ai có liên kết đều xem được'");
    }
    const text = await res.text();
    if (/<!doctype html|<html/i.test(text.slice(0, 300))) {
      throw new HttpError(400, "Google Sheet đang ở chế độ riêng tư — hãy bật quyền 'Bất kỳ ai có liên kết đều xem được'");
    }
    csv = text;
  }

  if (!csv.trim()) throw new HttpError(400, "Thiếu dữ liệu Google Sheet hoặc file CSV");
  const { headers, rows } = parseCsv(csv);
  if (headers.length === 0 || rows.length === 0) throw new HttpError(400, "Danh sách trống hoặc không có dòng dữ liệu nào");

  const limitedRows = rows.slice(0, 500);
  const sampleRows = limitedRows.slice(0, 3);
  const textFields = c.config.texts.map((t) => ({ id: t.id, label: t.label }));
  const fallback = heuristicMap(headers, sampleRows, textFields);

  // Ask AI to intelligently understand column semantics and propose exact mapping for user confirmation
  const aiRes = await aiJson<{
    nameCol: string;
    emailCol: string;
    photoCol: string;
    textCols: Record<string, string>;
    note: string;
  }>({
    system: [
      "Bạn là trợ lý ánh xạ dữ liệu sự kiện cho GODA.Frame.",
      "Đọc danh sách tên cột (headers) và 3 dòng dữ liệu mẫu từ Google Form/Sheet, sau đó đề xuất ánh xạ chính xác vào các trường của thiệp mời.",
      'Trả về JSON đúng cấu trúc: { "nameCol": string, "emailCol": string, "photoCol": string, "textCols": { "<textFieldId>": "<tên cột chính xác trong headers hoặc rỗng>" }, "note": "giải thích ngắn gọn bằng tiếng Việt những gì AI đã nhận diện để người dùng xác nhận" }.',
      "CHÚ Ý: Mọi giá trị tên cột phải khớp CHÍNH XÁC từng ký tự với một phần tử trong headers (hoặc chuỗi rỗng nếu không có cột phù hợp).",
    ].join(" "),
    user: JSON.stringify({ headers, sampleRows, textFields }),
    userId: user.id,
  });

  const validHeader = (h?: string) => (h && headers.includes(h) ? h : "");
  const aiMapping = aiRes.data
    ? {
        nameCol: validHeader(aiRes.data.nameCol) || fallback.nameCol,
        emailCol: validHeader(aiRes.data.emailCol) || fallback.emailCol,
        photoCol: validHeader(aiRes.data.photoCol) || fallback.photoCol,
        textCols: Object.fromEntries(
          textFields.map((tf) => [tf.id, validHeader(aiRes.data?.textCols?.[tf.id]) || fallback.textCols[tf.id] || ""]),
        ),
      }
    : fallback;

  const aiNote =
    aiRes.data?.note ||
    `Đã tự phân tích ${headers.length} cột và ${limitedRows.length} khách mời. Vui lòng kiểm tra lại bảng ghép cột bên dưới trước khi xác nhận nhập.`;

  return ok({
    headers,
    totalRows: limitedRows.length,
    sampleRows,
    rows: limitedRows,
    aiMapping,
    aiNote,
  });
});
