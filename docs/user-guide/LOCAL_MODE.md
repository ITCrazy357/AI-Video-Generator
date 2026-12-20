# Local Production Mode

Khung Hình Local phục vụ sản xuất cá nhân trên loopback. Mở bằng `Mo-ung-dung.cmd` hoặc `node app.mjs`. Cấu hình mặc định là `APP_MODE=local`, `NODE_ENV=development`, SQLite, media trên filesystem và cổng 4286. Launcher vẫn hỗ trợ Node từ PATH hoặc thư mục NVM Windows.

SQLite schema 10, storyboard, Timeline, media, sao lưu và lịch sử được giữ lại. Có thể dùng PostgreSQL với `DATABASE_DRIVER=postgres` và `DATABASE_URL`. [Bốn bước](USER_FLOWS.md) dùng FFmpeg, FFprobe và giọng nhập ngoài. Live tắt mặc định. Xem [quản lý kết nối](AI_CONNECTION_MANAGEMENT.md).

`APP_MODE=local NODE_ENV=production` giữ profile kiểm tra triển khai Phase 09.1, chỉ phục vụ health/readiness. Đây là profile kiểm kết nối, không phải Local Editor. Chuyển sang Demo bằng một tiến trình riêng. [Cấu hình môi trường](../development/ENVIRONMENT_SETUP.md)
