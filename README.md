# Khung Hình

**Khung Hình 14.1.2** dùng OpenAI và Kling AI trên máy cá nhân. Bản Local mở ở cổng 4287 và tắt Live khi khởi động. Xem [trạng thái máy chủ](https://khung-hinh-portfolio.onrender.com/health) để đối chiếu phiên bản đang chạy trên Render.

Khung Hình là xưởng dựng video cá nhân trên Windows. Từ kịch bản, ảnh và clip, bạn có thể ghép lời đọc, nhạc, phụ đề rồi xuất MP4 hoặc tải bộ tư liệu để dựng tiếp trong CapCut. Quy trình dùng tệp có sẵn hoạt động ngoại tuyến.

[Mở Khung Hình](https://khung-hinh-portfolio.onrender.com/) · [Giới thiệu và Demo](https://khung-hinh-portfolio.onrender.com/showcase) · [Hướng dẫn sử dụng](docs/user-guide/USER_FLOWS.md) · [Tài liệu kỹ thuật](docs/README.md)

## Dùng thử trên trình duyệt

Tại [Dự án gần đây](https://khung-hinh-portfolio.onrender.com/), chọn **Tiếp tục** ở thẻ **Tu tiên** để thử dựng một cảnh từ ảnh. Chọn **Dựng ảnh tĩnh bằng FFmpeg**, duyệt clip rồi xuất MP4 hoặc tải gói CapCut. Mỗi khách có bản riêng.

Để tự làm từ đầu, chọn **Tạo video**. Dán kịch bản, mỗi dòng một cảnh. Chọn **Dùng nguyên văn**, duyệt nội dung rồi tải ảnh hoặc nhập clip. Duyệt clip, thêm giọng đọc hoặc chọn xuất không lời. Tải kết quả trước khi phiên kết thúc.

Trong [Portfolio của Phase 14](docs/user-guide/PORTFOLIO_GUIDE.md), mở **Cài đặt → Cập nhật hạn mức**. Khi có tài trợ, khách có thể tạo kịch bản và ảnh OpenAI sau khi duyệt dự toán. Tất cả các phiên dùng chung 2 USD cho toàn đợt. Một khách có thể dùng hết phần còn lại. Kling chỉ có trên máy cá nhân.

Bấm **Xóa** trên thẻ dự án và xác nhận để chuyển vào **Thùng rác**. Bấm **Khôi phục** để lấy lại dự án. Với mẫu chưa mở phiên, chọn **••• → Xóa dự án**. Thùng rác trên Portfolio chỉ tồn tại trong phiên khách.

## Chạy trên máy

1. Cài Node.js từ 22.16 có `node:sqlite` và `backup`.
2. Đặt `ffmpeg.exe` và `ffprobe.exe` vào `tools/` cạnh `app.mjs`. Có thể dùng `FFMPEG_PATH`, `FFPROBE_PATH` hoặc PATH. Git không chứa hai binary.
3. Nhấp đúp [Mo-ung-dung.cmd](Mo-ung-dung.cmd). Giữ cửa sổ lệnh mở và vào [Khung Hình](http://127.0.0.1:4287/). Dừng bằng Ctrl+C sau khi lưu và chờ xử lý xong.

SQLite là mặc định. Chạy `npm ci` khi cần [PostgreSQL](docs/development/POSTGRESQL_SETUP.md). Xem [cấu hình môi trường](docs/development/ENVIRONMENT_SETUP.md) khi đổi cổng hoặc thư mục dữ liệu.

## Tạo video

Chọn **Tạo video** để nhập kịch bản, duyệt ảnh và clip theo cảnh, sau đó thêm âm thanh ngoài cùng SRT/VTT. Tải bộ tư liệu CapCut ngay từ bước Clip hoặc dựng và kiểm tra MP4 tại bước cuối. **Dự án** cho phép lưu, mở lại và [sao lưu](docs/user-guide/BACKUP_RECOVERY.md).

Local hỗ trợ OpenAI cho văn bản và hình ảnh, Kling AI cho video. Kết nối Cloud và Live tắt khi khởi động. Mỗi lần gửi cần kiểm tra quyền, dự toán và xác nhận. Xem [Cài đặt AI](docs/user-guide/AI_CONNECTION_MANAGEMENT.md). [Portfolio](docs/user-guide/PORTFOLIO_GUIDE.md) dùng phiên cách ly, không nhận khóa API.

### Phim đầu tiên

1. Chọn **Tạo video**, đặt 120 giây và 9:16. Dán mỗi cảnh một dòng, chọn **Dùng nguyên văn** rồi **Duyệt nội dung và chọn hình**. Với bản có nhiều vai, dùng dạng `Lan: Xin chào`.
2. Chọn **Tải lời đọc** để mang văn bản tới dịch vụ lồng tiếng bên ngoài. Dùng **Hướng dẫn đọc** và **Kịch bản TXT** khi cần. Có thể nhập giọng trước để khớp thời lượng.
3. Tải ảnh, chọn **Dùng ảnh này**, sau đó **Nhập clip** hoặc **Dựng ảnh tĩnh bằng FFmpeg**. Xem từng đoạn, chọn **Duyệt clip**. Từ **Tải tư liệu cho CapCut** lấy ZIP, giải nén và xếp theo CSV.
4. Chọn **Dựng tự động bằng FFmpeg**. Thả giọng, xác nhận thứ tự, chọn **Khớp hình theo giọng** hoặc **Xuất không lời**. Chọn **Dựng và xem MP4** rồi **Tải MP4**. Có thể tải riêng SRT.

Khi thiếu công cụ, kiểm tra tên tệp trong `tools/` và mở lại launcher. Nếu cổng bận, đặt biến `PORT` khác trong cửa sổ khởi động. Nếu xung đột khi lưu, giữ nguyên tab có nháp và mở bản mới nhất ở tab khác để đối chiếu. Sao lưu từ menu **•••** trước khi phục hồi sang dự án mới.

## Kiến trúc

Node.js phục vụ HTML, CSS và JavaScript theo chế độ do máy chủ chọn. Worker xử lý media bằng FFmpeg. Dự án lưu theo phiên bản, tệp nguồn được giữ riêng.

| Thư mục | Vai trò |
| --- | --- |
| `backend/`, `shared/` | HTTP, cơ sở dữ liệu, hàng đợi, xử lý media và mô hình dùng chung |
| `frontend/`, `prompts/` | Giao diện Local, Portfolio, Demo và mẫu lệnh |
| `tools/`, `docker/` | Công cụ Windows trên máy và Compose kiểm thử PostgreSQL |
| `tests/`, `scripts/`, `examples/`, `demo/` | Kiểm thử, vận hành, dữ liệu mẫu |
| `data/`, `storage/`, `output/` | Dữ liệu riêng và đầu ra trên máy, không đưa vào Git |

[Kiến trúc](docs/architecture/ARCHITECTURE.md) · [API](docs/architecture/API.md) · [Kiểm thử ngoại tuyến](docs/development/CLEANUP.md) · [Lộ trình](ROADMAP.md)
