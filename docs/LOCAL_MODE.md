# Local Production Mode

Khung Hình Local phục vụ sản xuất cá nhân trên loopback. Mở bằng `Mo-ung-dung.cmd` hoặc `node app.mjs`. Cấu hình mặc định là `APP_MODE=local`, `NODE_ENV=development`, SQLite, media trên filesystem và cổng 4286. Launcher vẫn hỗ trợ Node từ PATH hoặc thư mục NVM Windows.

SQLite schema 7, storyboards, timeline, lưu media, backup và lịch sử giữ hợp đồng hiện tại. Có thể dùng PostgreSQL với `DATABASE_DRIVER=postgres` và `DATABASE_URL`. FFmpeg và nhà cung cấp âm thanh Windows có thể dùng nếu đã cài. Live tắt mặc định. Khi một tác vụ AI cần quyền, thông báo và liên kết API Access Control của Phase 04.1 tiếp tục hoạt động.

`APP_MODE=local NODE_ENV=production` giữ profile kiểm tra triển khai Phase 09.1, chỉ phục vụ health/readiness. Đây là profile kiểm kết nối, không phải Local Editor. Chuyển sang Demo bằng một tiến trình riêng. [Cấu hình môi trường](ENVIRONMENT_SETUP.md)
