# Kế hoạch triển khai Khung Hình

Phase 09.2 thay kế hoạch dịch vụ nhiều tài khoản bằng **Local Production và Portfolio Demo**. Render dự kiến phục vụ một web service Demo. Local tiếp tục chạy độc lập bằng SQLite hoặc PostgreSQL và lưu media trên máy. Schema owner nullable Phase 09.1 được giữ để bảo toàn lịch sử migration, không được dùng để tạo tài khoản hay gán quyền.

1. **Phase 09.3**. Rà repo trước khi phát hành và kiểm tra Docker từ checkout sạch. Chuẩn bị Blueprint cho nhánh `main`, Docker context ở gốc, origin lấy từ Render và health check `/ready`. Thực hiện triển khai khi được yêu cầu. Xem [Render deployment](../development/RENDER_DEPLOYMENT.md).
2. **Phase 09.4**. Kiểm link online từ mạng khác, cold start, tải mẫu, bộ đệm Range, browser storage, reset, media đồng thời và khả năng phục hồi sau restart.
3. Giữ Local Mode ngoài hạ tầng công khai. Neon và Backblaze B2 là hạ tầng tùy chọn nếu dự án thay đổi nhu cầu trong tương lai. Demo hiện không cần hai dịch vụ này.

Dùng file image và biến môi trường đã kiểm chứng để quay lại release. Nếu Demo phát sinh lỗi, khóa hoặc phục hồi service Demo, giữ Local và các bản nháp trên trình duyệt. [Giới hạn Render Free](https://render.com/docs/free)
