# GODA.Frame (`frame.goda.media` / `khunghinh.app`) — Tài liệu Tổng quan Sản phẩm & Toàn bộ Tính năng

> **Mục đích tài liệu:** Tổng hợp đầy đủ kiến trúc, toàn bộ tính năng và các yêu cầu đã hoàn thiện trên hệ thống **GODA.Frame** (chạy song song trên `https://frame.goda.media` và `https://khunghinh.app`) để phục vụ đọc hiểu sản phẩm, tư vấn phát triển, viết nội dung bán hàng/hướng dẫn hoặc lên kế hoạch mở rộng.

---

## 1. Tổng quan Sản phẩm & Định vị

**GODA.Frame** là nền tảng tạo **Frame Avatar** và **Thiệp mời cá nhân hoá** chuyên nghiệp cho doanh nghiệp, sự kiện, cộng đồng và cá nhân — tích hợp AI xử lý ảnh ngay trên thiết bị, tự động hoá tạo & gửi thiệp hàng loạt, đo lường hiệu quả lan toả theo thời gian thực và mạng lưới Cộng đồng chia sẻ mẫu thiết kế.

- **Tên miền vận hành song song:** `https://frame.goda.media` và `https://khunghinh.app` (hỗ trợ cả tên miền dùng chung miễn phí, wildcard subdomain `<slug>.khunghinh.app` và tên miền riêng của từng doanh nghiệp).
- **Công nghệ cốt lõi:**
  - **Frontend & Backend:** Next.js 15.5 (App Router), React, Tailwind CSS v4, TypeScript.
  - **Cơ sở dữ liệu:** Neon PostgreSQL.
  - **Lưu trữ file:** Cloudflare R2 Object Storage (có hỗ trợ Public CDN URL tuỳ chỉnh như `https://cdn...`), dự phòng lưu trữ nội bộ.
  - **AI chạy tại trình duyệt (Zero-upload privacy):** MediaPipe (căn khuôn mặt, tách/thay/làm mờ nền ngay trên điện thoại khách — không gửi ảnh chân dung cá nhân lên máy chủ).
  - **AI phía máy chủ (Đa nhà cung cấp dự phòng):** Hỗ trợ Gemini, Groq, OpenRouter, Hugging Face, Claude xoay vòng theo thứ tự ưu tiên.
  - **Triển khai:** Vercel (Edge Middleware định tuyến đa tên miền, tối ưu cache giảm tải CPU & DB).

---

## 2. Trải nghiệm Khách tạo ảnh (End-User / Guest Flow)

Áp dụng tại link chiến dịch (`/f/[slug]`, `/[slug]` trên tên miền riêng, `<slug>.khunghinh.app`, hoặc khung nhúng `/embed/[slug]`):

- **Tạo ảnh trong 10 giây, bảo mật tuyệt đối:** Toàn bộ bước ghép ảnh, căn mặt, tách nền diễn ra ngay trên trình duyệt của khách.
- **AI tự căn khuôn mặt (MediaPipe):** Tự động nhận diện vị trí khuôn mặt và căn giữa chuẩn vào khung tròn/vuông/bo góc mà khách không cần kéo thả thủ công.
- **AI tách / thay / làm mờ nền:** Cho phép xoá phông, thay nền màu thương hiệu hoặc làm mờ hậu cảnh kiểu chân dung.
- **7 bộ lọc màu ảnh:** Gốc, Tươi sáng, Ấm áp, Film, Đen trắng…
- **Nhập thông tin & tuỳ biến chữ trên thiệp:** Hỗ trợ tới 6 trường thông tin (Họ tên, Chức danh, Đơn vị…), tự thu nhỏ chữ dài để vừa khung, hỗ trợ cho khách tự chọn màu/hiệu ứng chữ nếu BTC bật.
- **Gộp nhiều trải nghiệm trên 1 đường link:** Cho phép gộp cả **Frame Avatar** và **Thiệp mời** (hoặc nhiều phiên bản khung) trên cùng một đường link với thanh chuyển tab tiện lợi.
- **Tải ảnh PNG/JPG sắc nét & AI viết caption:** Sau khi tải ảnh, gợi ý sẵn caption mẫu kèm hashtag hoặc dùng AI viết caption đăng Facebook/Zalo/LinkedIn.

---

## 3. Studio Thiết kế Chiến dịch (`/dashboard/c/[id]`)

Trình thiết kế được tối ưu **trên 1 màn hình desktop** (cột công cụ cuộn độc lập bên trái + sân khấu căn chỉnh/xem trước cố định bên phải, không phải kéo lên xuống liên tục; trên mobile có khuyến nghị tối ưu trên desktop và giao diện gọn không tràn khung).

### 3.1. Căn chỉnh khung & AI thị giác máy tính
- **Kính lúp phóng to 3× khi kéo góc:** Khi kéo các điểm điều khiển khung ảnh tròn/vuông, hiển thị kính lúp zoom chi tiết để căn chuẩn từng pixel; hỗ trợ phím mũi tên dịch 1px.
- **AI nhận diện vùng tự động (`/api/ai/analyze-layout` + Computer Vision trên client):**
  - Tự động quét ảnh thiết kế để nhận diện ô trống đục lỗ (PNG) hoặc ô trắng/xám chưa xoá nền (JPG), đồng thời nhận diện các hộp nhập chữ (pill box).
  - **Blank-Band Scanner cho thiệp chỉ có chữ:** Tự động đo mật độ mực từng dòng ngang; nếu thiệp không có ô dán ảnh (ví dụ thiệp mời cổ điển) sẽ **tự tắt khung ảnh (`photo.enabled = false`)** và đặt trường *Họ và tên / Chức danh* vào đúng giữa khoảng trống lớn nhất giữa các dòng chữ in sẵn, tự chọn màu chữ tương phản cao.
- **AI xoá nền vùng ảnh (Đục lỗ trong suốt ngay trong Studio):**
  - Dành cho trường hợp người dùng tải lên ảnh JPG hoặc ảnh có vẽ ô tròn/vuông nhưng chưa xoá nền trong suốt.
  - 2 chế độ: **AI nhận diện nền ô** (có thanh độ nhạy) hoặc **Đục lỗ đúng hình** (có thanh làm mềm viền), kèm nút **Khôi phục ảnh gốc** 1 chạm.

### 3.2. Hiệu ứng chữ chuyên nghiệp kiểu Canva
- 12 hiệu ứng chữ áp dụng thật khi xuất ảnh: Đổ bóng, Nổi khối, Viền, Rỗng, Neon, Tiếng vọng, Glitch, Tách lớp, Nền chữ, Gradient, Nổi 3D.
- Hỗ trợ **uốn cong chữ** (vòng cung lên/xuống), giãn khoảng cách chữ, in nghiêng, in hoa, chọn nhiều font Việt hoá đẹp.

### 3.3. AI thiết kế khung & chiến dịch (Phân quyền bật/tắt theo gói `aiCreator`)
- Hỗ trợ ra lệnh bằng văn bản hoặc **giọng nói tiếng Việt realtime** (nói tới đâu hiện chữ tới đó, hỗ trợ khẩu lệnh dấu câu).
- AI tự dựng bộ cấu hình chiến dịch (tiêu đề, bảng màu, mẫu giao diện, hashtag, caption) hoặc vẽ nhiều phương án khung/thiệp từ kho mẫu & mô tả.
- **Kiểm soát bởi Admin:** Gắn quyền `aiCreator` trong `/admin/plans` (mặc định tắt ở gói cơ bản để giữ giao diện gọn, không gây rối người dùng; Admin bật/tắt tuỳ ý theo từng gói hoặc từng tài khoản).

### 3.4. Giao diện trang khách & Lưu trữ chiến dịch
- **9 giao diện mẫu** (Aura, Bold, Glass, Festive, Mono, Studio, Paper, Neon, Tự thiết kế) + nút **Tự phối màu từ ảnh frame**.
- Tuỳ chỉnh **ảnh thumbnail chia sẻ (OG Image)** khi gửi link qua Zalo/Facebook (tự động ghép Frame + tiêu đề, chỉ frame, ảnh bìa hoặc tải ảnh riêng).
- **Xoá mềm & Lưu trữ chiến dịch:** Người dùng có thể lưu trữ hoặc xoá chiến dịch khỏi dashboard; chiến dịch bị xoá vẫn được giữ trong thùng rác của Admin (`/admin/campaigns`) để khôi phục hoặc xoá vĩnh viễn.

---

## 4. Tự động hoá Tạo & Gửi Thiệp Hàng loạt (`/dashboard/c/[id]/guests`)

Giải pháp toàn trình **từ lúc khách đăng ký sự kiện đến lúc tự động nhận thiệp cá nhân hoá qua email** (phân quyền gói `batchAutomation`):

1. **Nhập danh sách đa nguồn:**
   - Dán link **Google Sheet công khai**, tải lên file **CSV**, hoặc thêm thủ công từng khách.
   - **Kết nối Google Form / Webhook realtime (`/api/campaigns/[id]/guests/webhook`):** Cấp sẵn URL Webhook + mã **Google Apps Script** mẫu; mỗi khi có khách đăng ký mới (kèm link ảnh chân dung Google Drive/URL), hệ thống tự động nhận dữ liệu và xử lý ngay.
2. **AI tự đọc & ánh xạ cột thông minh (`/api/campaigns/[id]/guests/inspect`):**
   - AI tự đọc tiêu đề cột và vài dòng mẫu từ Google Sheet/Form để nhận diện đâu là *Họ tên*, *Chức danh/Đơn vị*, *Email*, *Link ảnh chân dung*, sau đó **hiển thị bảng xác nhận cho người dùng kiểm tra lại** trước khi nhập hàng loạt.
3. **Xem trước, tinh chỉnh từng khách & tải về hàng loạt (.zip):**
   - Xem toàn bộ danh sách khách mời đã nhập, trạng thái tạo thiệp và trạng thái gửi mail.
   - **Tinh chỉnh riêng từng thiệp:** Nếu ảnh chân dung hoặc chữ của khách nào đó chưa ưng, bấm sửa trực tiếp (zoom/di chuyển ảnh, chỉnh nội dung chữ riêng cho khách đó).
   - **Xuất hàng loạt `.zip`:** Render toàn bộ thiệp trên trình duyệt và nén tải về một file `.zip` duy nhất.
4. **Tự động gửi thiệp về Email khách mời:**
   - Hỗ trợ gửi qua **SMTP** (Gmail App Password, Mail doanh nghiệp…) hoặc **Resend API**.
   - Hỗ trợ cấu hình **Email mặc định toàn hệ thống** (trong Admin) hoặc **Email riêng theo từng chiến dịch**.
   - Tự động render ảnh thiệp phía server (qua `next/og`) và đính kèm/gửi email ngay khi khách đăng ký mới qua Google Form Webhook.

---

## 5. Cộng đồng & Bảng xếp hạng Viral (`/community` & Block Trang chủ `#community`)

Biến nền tảng thành kênh khám phá và lan toả các thiết kế đẹp do cộng đồng tạo ra:

- **Công khai mẫu 1 chạm:** Trong tab **③ Chia sẻ** của mỗi chiến dịch, người dùng có thể bật công tắc **Chia sẻ lên Cộng đồng** và chọn **Chủ đề** (*Sự kiện & Hội nghị*, *Lễ hội & Kỷ niệm*, *Thương hiệu & Nội bộ*, *Thiệp mời & Gala*, *Cá nhân & Cộng đồng*).
- **Bảng xếp hạng công khai theo 3 chế độ (`/api/community`, cache 60s):**
  - **🔥 Đang Trend (48 giờ qua):** Xếp hạng theo tốc độ tăng trưởng lượt tạo ảnh, lượt chia sẻ, lượt xem gần nhất và độ mới của chiến dịch.
  - **🏆 Top Tuần (7 ngày qua):** Xếp hạng theo lượt tạo & lượt xem thực tế trong tuần.
  - **📅 Top Tháng (30 ngày qua):** Xếp hạng theo lượt tạo & lượt xem trong tháng.
- **Hiển thị trực quan & minh bạch:**
  - Huy chương **🥇 #1 / 🥈 #2 / 🥉 #3**, nhãn **🔥 HOT**, tên tác giả/tổ chức, thống kê công khai (lượt tạo, lượt xem, tổng số mẫu, số nhà sáng tạo).
  - Nút **Tạo ảnh ngay →** (ghi nhận nguồn `?src=community`) và nút xem **Báo cáo lan toả (`/r/[slug]`)** nếu tác giả bật công khai báo cáo.
- **Trang khám phá chuyên biệt `/community`:** Có thêm thanh tìm kiếm theo tên chiến dịch, tác giả, `#hashtag` và bộ lọc theo loại (Frame Avatar / Thiệp mời) + chủ đề.
- **Block trên Trang chủ:** Quản trị viên bật/tắt, kéo thả vị trí, đổi tiêu đề, chọn tab xếp hạng mặc định và số lượng mẫu hiển thị ngay trong `/admin/site`.

---

## 6. Hệ thống Tên miền Đa tầng & Chia sẻ

1. **Chạy song song 2 tên miền nền tảng:** `frame.goda.media` và `khunghinh.app` đều chạy đầy đủ trang chủ, đăng nhập, dashboard và link chiến dịch.
2. **Tên miền dùng chung miễn phí (`sharedDomains`):**
   - Admin thêm các tên miền đẹp (VD: `khunghinh.app`, `frame.fpt.one`, `ftel.club`…) ngay trong `/admin/site` → **Thương hiệu & Menu**.
   - Tích hợp **Kết nối Vercel API ngay trong ứng dụng** (nhập Token + Project ID 1 lần): tự động gắn tên miền vào đúng Project Vercel, kiểm tra bản ghi DNS thực tế (`A` / `CNAME`), hiển thị bản ghi TXT `_vercel` nếu cần xác minh HTTPS — không cần mở Vercel Dashboard mỗi lần thêm tên miền.
   - Mọi người dùng (kể cả gói Free) đều thấy danh sách tên miền dùng chung trong `/dashboard/domains` và chọn trực tiếp trong tab **Chia sẻ**.
3. **Tuỳ chọn Subdomain chiến dịch:**
   - Khi chọn tên miền chia sẻ (VD: `khunghinh.app`), người dùng có thể chọn kiểu đường dẫn:
     - Chuẩn: `https://khunghinh.app/f/ai-thuc-chien`
     - Subdomain gọn đẹp: `https://ai-thuc-chien.khunghinh.app` (hỗ trợ wildcard subdomain `*.khunghinh.app`).
   - Tự động đồng bộ tên miền đã chọn cho: **Link chia sẻ, Mã QR, Link đo lường theo kênh (`?src=facebook/zalo/email/workplace`), Link báo cáo công khai (`/r/...`), Mã nhúng `<iframe>` và khung xem trước thumbnail**.
4. **Tên miền riêng của doanh nghiệp & White-label Portal (`/dashboard/domains`, `/dashboard/brand`, `/p/[uid]`):**
   - Gắn tên miền riêng (`frame.congty.vn`), tự động kiểm tra DNS (TXT + CNAME/A) và gắn Vercel.
   - Cổng thương hiệu riêng với logo, màu sắc, favicon và trang chủ liệt kê các chiến dịch của riêng doanh nghiệp.

---

## 7. Đo lường Hiệu quả, Báo cáo Công khai & Nhúng Website

- **Trang Báo cáo sinh động (`/dashboard/c/[id]/stats` & `/r/[slug]`):**
  - Hiệu ứng số nhảy tăng dần, biểu đồ cột mọc lên và thanh ngang chạy mượt theo ngày, thiết bị, nguồn truy cập (`qr`, `facebook`, `zalo`, `email`, `community`, `home-demo`, `embed:...`).
  - Xuất dữ liệu CSV (theo phân quyền gói `exportCsv`).
- **Công khai Dashboard Báo cáo (`/r/[slug]`):** Bật 1 chạm trong tab Chia sẻ để gửi ban lãnh đạo/khách hàng xem tiến độ lan toả theo thời gian thực (tự động ẩn dữ liệu cá nhân nhạy cảm).
- **Nhúng vào Website / Landing Page (`/dashboard/integrations`):**
  - 3 chế độ nhúng: **Nút + Popup**, **Khung trực tiếp trong trang (`widget.js`)**, và **`<iframe>` thuần**.
  - Cho phép Admin nhúng thẳng chiến dịch thật vào khối **Demo tương tác** ngay trên Trang chủ để khách trải nghiệm và đo lường thật dưới nguồn `?src=home-demo`.
- **REST API cho doanh nghiệp (`/api/v1/campaigns`, `/api/v1/campaigns/[id]/events`):** Tạo & thu hồi API Key (`gf_live_...`) để đồng bộ dữ liệu về Google Sheets, Power BI hoặc hệ thống nội bộ.

---

## 8. Bảng giá, So sánh Gói & Thanh toán Tự động (SePay + Zalo)

- **Block Bảng giá & So sánh gói (`#pricing`) trên Trang chủ:**
  - Đồng bộ trực tiếp danh sách gói, giá tiền, hạn mức và bảng so sánh chi tiết 15+ tính năng từ `/admin/plans`.
  - Admin cấu hình linh hoạt trong `/admin/site`:
    - Bật/tắt hiển thị giá tiền hoặc chỉ hiển thị *"Liên hệ"*.
    - Bật/tắt bảng so sánh chi tiết.
    - **3 chế độ hành động khi bấm mua/nâng cấp:**
      1. **Chỉ liên hệ Zalo:** Nhập SĐT Zalo → bấm mở trực tiếp `https://zalo.me/<SĐT>`.
      2. **Thanh toán tự động SePay (VietQR):** Mở modal tạo mã VietQR động kèm nội dung chuyển khoản chuẩn `<TIỀN_TỐ> <MÃ_GÓI> <ID_USER>` có nút sao chép nhanh.
      3. **Kết hợp (Hybrid):** Gói có giá số cụ thể mở QR SePay; gói ghi *"Liên hệ"* mở Zalo.
- **Webhook nâng cấp tự động qua SePay (`/api/webhooks/sepay`):**
  - Xác thực `Authorization: Apikey <SEPAY_WEBHOOK_KEY>`, tự đọc mã gói & ID người dùng từ nội dung chuyển khoản, đối chiếu số tiền, tự động nâng hạng tài khoản trong database và ghi Audit Log.
- **Hiển thị gói đang dùng & luồng nâng cấp xuyên suốt:**
  - Sidebar luôn hiển thị thẻ gói hiện tại + số chiến dịch đã dùng + modal xem chi tiết & nâng cấp.
  - Toàn bộ màn hình tính năng bị khoá (Nhúng, API, Tên miền riêng, Thương hiệu riêng, Tự động hoá thiệp, Tài khoản) đều hiển thị thông báo **"Liên hệ GODA.MEDIA hoặc nâng cấp gói để mở tính năng."** gắn hyperlink trỏ thẳng về `/#pricing`.

---

## 9. Hệ thống Quản trị Toàn diện (Super Admin `/admin/*`)

1. **Tổng quan (`/admin`):** Số liệu toàn hệ thống (người dùng, chiến dịch, lượt tạo, dung lượng).
2. **Giao diện hệ thống (`/admin/site`):**
   - Xem trước trực tiếp Desktop/Mobile song song với cột chỉnh sửa.
   - Chỉnh Logo, Favicon, **Tên thương hiệu & Slogan bên cạnh logo**, màu sắc, SEO.
   - Quản lý danh sách **hyperlink thanh Menu** (desktop + menu 3 gạch ☰ trên mobile).
   - Chỉnh toàn bộ các khối trang chủ (Hero, Demo nhúng chiến dịch thật, Cộng đồng, Các bước, Ứng dụng & chỉ số, Lưới tính năng, Bảng giá & SePay/Zalo, CTA), kéo thả thứ tự, bật/tắt từng khối.
   - Tuỳ chỉnh nội dung, ảnh, màu nền/chữ/điểm nhấn cho trang **Đăng nhập (`/login`)**.
   - Quản lý **Tên miền dùng chung** & **Kết nối Vercel API**.
3. **Khoá AI & Ưu tiên (`/admin/ai`):**
   - Quản lý nhiều API Key (Gemini, Groq, OpenRouter, Hugging Face, Claude) chạy xoay vòng ưu tiên + tự động chuyển dự phòng khi hết hạn mức.
   - Nút **Lấy danh sách model** trực tiếp từ API nhà cung cấp và nút **Kiểm tra** từng khoá.
   - Phân bổ khoá **dùng chung toàn hệ thống** hoặc **gán riêng cho từng tài khoản** (người dùng cuối không bao giờ thấy thông báo hay hướng dẫn tự lấy API key).
4. **Lưu trữ Cloudflare R2 (`/admin/storage`):**
   - Cấu hình Account ID, Bucket, Access Key, Secret Key, Prefix và **Public CDN URL** (VD: `https://dcn-fame.goda.media`), có nút **Kiểm tra kết nối R2** và công tắc bật/tắt lưu file mới lên R2.
5. **Gói dịch vụ (`/admin/plans`):**
   - Tạo/sửa các gói (Free, Pro, Business…), cấu hình 16 quyền/hạn mức (`maxCampaigns`, `maxStorageMB`, `maxDomains`, `invitation`, `premiumTemplates`, `removeBranding`, `whiteLabel`, `aiFace`, `aiBackground`, `aiCaption`, `aiCreator`, `customDomain`, `embed`, `api`, `exportCsv`, `batchAutomation`).
6. **Người dùng, Bảo mật & Email hệ thống (`/admin/users`):**
   - Quản lý tài khoản, đổi gói, khoá/mở tài khoản, ghi đè quyền riêng từng user, bật/tắt mở đăng ký mới.
   - **Chống bot & spam đăng ký (Cloudflare Turnstile):** Nhập Site Key & Secret Key, bật/tắt lưu trực tiếp trong Admin; kết hợp Honeypot, kiểm tra thời gian điền form và Rate Limit chống spam/DDoS.
   - **Cấu hình Email hệ thống (SMTP / Resend):** Dùng cho tính năng tự động gửi thiệp.
7. **Chiến dịch (`/admin/campaigns`) & Nhật ký (`/admin/logs`):**
   - Quản lý toàn bộ chiến dịch toàn hệ thống, bao gồm thùng rác chiến dịch người dùng đã xoá (khôi phục hoặc xoá vĩnh viễn) và xem lịch sử thao tác (Audit Logs).

---

## 10. Bảo mật & Tối ưu Hiệu năng

- **Chống spam & bot:** Cloudflare Turnstile (hỗ trợ đa tên miền `frame.goda.media` + `khunghinh.app`), Honeypot, kiểm tra tốc độ submit form, Rate Limiting cho đăng ký, đăng nhập, upload, AI và webhook.
- **Bảo mật phiên & dữ liệu:** JWT ký bằng `AUTH_SECRET`, mật khẩu hash an toàn, mã hoá AES-256-GCM cho các khoá bí mật lưu trong DB (AI Keys, R2 Secret, Turnstile Secret, SMTP Password), làm sạch CSS tuỳ chỉnh (`sanitizeCss`), bảo vệ header chống Clickjacking (cho phép iframe riêng ở `/embed/*`).
- **Tối ưu chi phí Vercel & Neon Postgres:**
  - Cache 30–60 giây cho cấu hình site, bảng gói, bảng xếp hạng Cộng đồng, metadata tracking (`/api/track`) và thống kê (`getStats`).
  - Lọc bot User-Agent khỏi `/api/track` để không ghi rác vào bảng `events`.
  - Throttle dọn dẹp file tải tạm (`/api/dl`) mỗi 5 phút.

---

## 11. Bản đồ Đường dẫn & API chính

| Nhóm | Đường dẫn | Chức năng |
| :--- | :--- | :--- |
| **Công khai** | `/`, `/community`, `/#pricing` | Trang chủ, Cộng đồng & Bảng xếp hạng, Bảng giá |
| **Khách tạo ảnh** | `/f/[slug]`, `/embed/[slug]`, `/r/[slug]` | Trang tạo frame/thiệp, Bản nhúng, Báo cáo công khai |
| **Đa tên miền** | `/site/[host]/[[...path]]`, `/p/[uid]` | Tên miền riêng, Tên miền dùng chung, Subdomain `<slug>.khunghinh.app`, Portal |
| **Người dùng** | `/dashboard`, `/dashboard/new`, `/dashboard/c/[id]` | Quản lý chiến dịch, Tạo mới, Studio thiết kế |
| **Tự động hoá** | `/dashboard/c/[id]/guests`, `/dashboard/c/[id]/stats` | Danh sách khách & gửi thiệp tự động, Thống kê chi tiết |
| **Tích hợp** | `/dashboard/domains`, `/dashboard/integrations`, `/dashboard/brand`, `/dashboard/account` | Tên miền, Mã nhúng & REST API, Thương hiệu riêng, Tài khoản |
| **Quản trị** | `/admin`, `/admin/users`, `/admin/plans`, `/admin/site`, `/admin/ai`, `/admin/storage`, `/admin/campaigns`, `/admin/logs` | Toàn bộ khu vực Super Admin |
| **API nổi bật** | `/api/community`, `/api/webhooks/sepay`, `/api/campaigns/[id]/guests/webhook`, `/api/ai/analyze-layout`, `/api/admin/shared-domains`, `/api/v1/campaigns` | Cộng đồng, Thanh toán SePay, Google Form Webhook, AI nhận diện vùng, Tên miền dùng chung, REST API |
