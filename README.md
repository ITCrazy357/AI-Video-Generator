# Khung Hình

**[Mở Portfolio trên Render](https://khung-hinh-portfolio.onrender.com/)** · [Kiến trúc](docs/ARCHITECTURE.md)

Bạn có thể mở hai xưởng mà không cần đăng nhập. Nếu dịch vụ miễn phí đang ngủ, lần mở đầu tiên có thể mất khoảng một phút.

- **Mở xưởng chỉnh sửa** bắt đầu với dự án trống. Bạn có thể tự soạn kịch bản, lập storyboard, nhập media, dựng Timeline và xuất tệp. Khi chọn thao tác AI, ứng dụng báo cần API key. Bản công khai hiện chưa nhận khóa hoặc kết nối model.
- **Mở bản Demo** dùng cùng giao diện xưởng với dự án mẫu và Mock. Vào **Xưởng biên kịch → Ý tưởng → Tạo ý tưởng** để thử quy trình. Nếu hết phiên, nút tự mở [Demo rút gọn](https://khung-hinh-portfolio.onrender.com/preview).
- Trong Demo, bấm **Hướng dẫn tạo video** để xem từng khu vực từ chủ đề và ý tưởng đến xuất video. Hướng dẫn trên bản xem nhanh kết thúc ở bước tải phụ đề hoặc JSON.


Khung Hình là xưởng sản xuất video trên máy cá nhân và bản trình diễn kỹ thuật cho portfolio Backend Developer. Dự án giải quyết việc phối hợp kịch bản, tài sản, storyboard, QC, clip, âm thanh và phụ đề qua một chuỗi có phiên bản, có thể tiếp tục khi xử lý media bị gián đoạn.

## Xuất video trên máy cá nhân

Mở **Timeline → Xuất MP4 → Cấu hình xuất**. Chọn YouTube, TikTok, Facebook Reels, bài đăng vuông hoặc tùy chỉnh. Mặc định **Theo Timeline** giữ cách xuất trước đây. Có thể tạo nhiều tệp từ cùng bản dựng. Hàng đợi cho tải video và thông số JSON của từng bản xuất nâng cao. Xem [hướng dẫn xuất video](docs/TIMELINE_RENDER.md).

## Trải nghiệm hai chế độ

| | Local Mode | Demo Mode |
| --- | --- | --- |
| Dùng cho | Sản xuất video cá nhân | Trải nghiệm portfolio bằng trình duyệt |
| Dữ liệu | SQLite mặc định hoặc PostgreSQL và media cục bộ | Ba mẫu công khai và bản nháp riêng theo trình duyệt |
| AI và media | API Access Control, FFmpeg, Windows Speech có sẵn, Live tắt mặc định | Mock ý tưởng/kịch bản, hàng đợi mô phỏng, video mẫu đã dựng |
| Bắt đầu | Chạy `Mo-ung-dung.cmd` và mở `http://127.0.0.1:4286` | Chạy cấu hình Demo tại cổng 4287 hoặc image Docker |

Render dùng `APP_MODE=portfolio` để chạy cả hai xưởng từ cùng mã frontend và backend. Mỗi lựa chọn có phiên, SQLite và media riêng với giới hạn FFmpeg. [Hướng dẫn Portfolio](docs/RENDER_DEPLOYMENT.md)

Cần Node.js 22.16 trở lên. SQLite cục bộ chạy trực tiếp với `node app.mjs`. Cài `npm ci` khi chạy PostgreSQL hoặc công cụ migration. FFmpeg trên PATH hoặc đặt `FFMPEG_PATH`. Hướng dẫn chi tiết ở [Local Mode](docs/LOCAL_MODE.md) và [Demo Mode](docs/DEMO_MODE.md).

```powershell
$env:APP_MODE='demo'
$env:NODE_ENV='test'
$env:PORT='4287'
node app.mjs
```

```powershell
docker build --target demo -t khung-hinh:demo .
docker run --rm -p 127.0.0.1:4287:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:4287 khung-hinh:demo
```

## Kiến trúc và luồng xử lý

```mermaid
flowchart LR
    L[Local Editor] --> A[Node HTTP]
    A --> DB[(SQLite hoặc PostgreSQL)]
    A --> Q[Queue và lease]
    Q --> F[FFmpeg và media cục bộ]
    D[Portfolio Demo] --> M[API Mock văn bản]
    D --> S[Video và dữ liệu mẫu chỉ đọc]
    D --> B[Bản nháp trong trình duyệt]
```

**Ý tưởng → kịch bản → tài sản → storyboard → shot → QC → Timeline → âm thanh/phụ đề → bản xuất.** Frontend HTML/CSS/JS thuần dùng chung module lập shot, tài sản, Timeline, preview và SRT. Xưởng dùng transaction và revision để bảo toàn chỉnh sửa, token idempotency và lease để khôi phục worker, SSE để cập nhật tiến độ. Demo rút gọn dùng dữ liệu mẫu, lưu bản nháp trong trình duyệt và chỉ truy cập API công khai theo allowlist. [API Local](docs/API.md) · [API Demo và allowlist](docs/PUBLIC_DEMO_SECURITY.md) · [Schema và phiên bản](docs/DATABASE.md) · [Migration](docs/DATABASE_MIGRATION.md)

### Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| `frontend/local/` | Từng màn hình Local có thư mục riêng gồm HTML, CSS và JavaScript. |
| `frontend/demo/` | Giao diện portfolio và media công khai trong `media/`. |
| `frontend/common/` | Thành phần giao diện dùng ở nhiều màn hình, gồm trình phát Timeline. |
| `shared/` | Nghiệp vụ dùng chung cho Node.js và trình duyệt, gồm storyboard, Timeline, âm thanh và phụ đề. |
| `backend/` | Định tuyến, dữ liệu, hàng đợi và xử lý media. |
| `docs/`, `tests/`, `scripts/` | Tài liệu, kiểm thử và lệnh bảo trì. |

Khởi động từ `app.mjs` hoặc `Mo-ung-dung.cmd` ở thư mục gốc. Các địa chỉ màn hình như `/storyboard.html` và `/timeline.html` vẫn dùng được. [Hướng dẫn Windows](docs/BAT-DAU.txt)

## Kiểm thử và hiệu năng

`npm test` chạy hồi quy Phase 01–09. `node tests/phase091.mjs` chạy tích hợp SQLite và có tùy chọn PostgreSQL Docker. `npm run test:demo` kiểm tra cô lập mode, API, Range, Mock và trình duyệt nếu đã thiết lập Playwright qua `PW`. `tests/benchmark092.mjs` đo các nhóm từ 1 đến 10 phiên Chrome cục bộ. Xem số liệu đo và môi trường trong [PROGRESS](PROGRESS.md).

Chạy `node tests/phase10.mjs` với Node.js, FFmpeg có libx264, libx265 và libass. Bài thử tự tạo kho tạm, kiểm các định dạng và xuất một phim mẫu 12 giây. Đặt `PW` trỏ đến Playwright có Chrome để kiểm thêm hộp thoại, gửi lệnh và tải JSON.

Chạy `node tests/portfolio.mjs` để kiểm tra workspace Portfolio. Nếu phát hành Demo rút gọn, `node tests/phase094.mjs` xác minh bản Demo đang hoạt động và gửi một yêu cầu Mock sau khi xác nhận đúng chế độ. [Kiểm tra sau phát hành](docs/RENDER_DEPLOYMENT.md)

## Phạm vi hiện tại

Local giữ chức năng dựng phim, quản lý dự án và bảo vệ API. Demo dùng bản sao giới hạn **6 dự án và 192 KiB**. Phép thử QC trong Demo kiểm liên kết và dữ liệu bản dựng. Ví dụ nhận xét hình ảnh ghi nhãn MOCK. Giọng Windows và render FFmpeg thuộc Local. Demo dùng video công khai đã mã hóa sẵn, không cần Neon, B2 hay API key. [Lộ trình](ROADMAP.md) · [Triển khai Render](docs/RENDER_DEPLOYMENT.md).
