# Khung Hình

Khung Hình là xưởng dựng video cá nhân trên Windows. Từ kịch bản, ảnh và clip, bạn có thể ghép lời đọc, nhạc, phụ đề rồi xuất MP4 hoặc tải bộ tư liệu để dựng tiếp trong CapCut. Quy trình dùng tệp có sẵn hoạt động ngoại tuyến.

[Mở Khung Hình](https://khung-hinh-portfolio.onrender.com/) · [Giới thiệu và Demo](https://khung-hinh-portfolio.onrender.com/showcase) · [Hướng dẫn sử dụng](docs/user-guide/USER_FLOWS.md) · [Tài liệu kỹ thuật](docs/README.md)

## Dùng thử trên trình duyệt

Tại [Dự án gần đây](https://khung-hinh-portfolio.onrender.com/), chọn **Tiếp tục** ở thẻ **Tu tiên** để thử dựng một cảnh từ ảnh. Chọn **Dựng ảnh tĩnh bằng FFmpeg**, duyệt clip rồi xuất MP4 hoặc tải gói CapCut. Mỗi khách có bản riêng.

Để tự làm từ đầu, chọn **Tạo video**. Dán kịch bản, mỗi dòng một cảnh. Chọn **Dùng nguyên văn**, duyệt nội dung rồi tải ảnh hoặc nhập clip. Duyệt clip, thêm giọng đọc hoặc chọn xuất không lời. Tải kết quả trước khi phiên kết thúc.

Xem hạn mức OpenAI trong **Cài đặt**. Chủ ứng dụng tài trợ kịch bản và ảnh khi dịch vụ được cấu hình và còn hạn mức. Khách không cần nhập khóa. Video dùng tệp hoặc FFmpeg. [Chi tiết phiên và giới hạn](docs/user-guide/PORTFOLIO_GUIDE.md).

## Chạy trên máy

1. Cài Node.js từ 22.16 có `node:sqlite` và `backup`.
2. Đặt `ffmpeg.exe` và `ffprobe.exe` vào `tools/` cạnh `app.mjs`. Có thể dùng `FFMPEG_PATH`, `FFPROBE_PATH` hoặc PATH. Git không chứa hai binary.
3. Nhấp đúp [Mo-ung-dung.cmd](Mo-ung-dung.cmd). Giữ cửa sổ lệnh mở và vào [Khung Hình](http://127.0.0.1:4286/). Dừng bằng Ctrl+C sau khi lưu và chờ xử lý xong.

SQLite là mặc định. Chạy `npm ci` khi cần [PostgreSQL](docs/development/POSTGRESQL_SETUP.md). Xem [cấu hình môi trường](docs/development/ENVIRONMENT_SETUP.md) khi đổi cổng hoặc thư mục dữ liệu.

## Tạo video

Chọn **Tạo video** để nhập kịch bản, duyệt ảnh và clip theo cảnh, sau đó thêm âm thanh ngoài cùng SRT/VTT. Tải bộ tư liệu CapCut ngay từ bước Clip hoặc dựng và kiểm tra MP4 tại bước cuối. **Dự án** cho phép lưu, mở lại và [sao lưu](docs/user-guide/BACKUP_RECOVERY.md).

Local hỗ trợ OpenAI cho văn bản và hình ảnh, Kling AI cho video. Kết nối Cloud và Live tắt khi khởi động. Mỗi lần gửi cần kiểm tra quyền, dự toán và xác nhận. Xem [Cài đặt AI](docs/user-guide/AI_CONNECTION_MANAGEMENT.md). [Portfolio](docs/user-guide/PORTFOLIO_GUIDE.md) dùng phiên cách ly, không nhận khóa API.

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
