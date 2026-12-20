# PostgreSQL Phase 09.1

## Phát triển và tích hợp

PostgreSQL 16 trở lên. Đã dùng PostgreSQL 17 trong Docker. `docker/compose.postgres.test.yml` chỉ publish địa chỉ loopback. Đặt mật khẩu riêng cho instance thử qua `KH_TEST_PG_PASSWORD`, sau đó chạy `docker compose --project-directory . -f docker/compose.postgres.test.yml up -d --wait`. Cổng mặc định của stack thử là 5433. Tách database cho từng bộ test hoặc lần nhập. Không trỏ biến test vào database làm việc.

`tests/phase091.mjs` luôn chạy phần SQLite và chạy thêm PostgreSQL khi có `KH_PHASE091_PG_URL` trỏ đến database tên `*_test` hoặc `*_test_*` còn trống trên loopback. `KH_TEST_DATABASE_URL` cho phép chạy các bộ Phase dùng harness phù hợp trên PostgreSQL. Node.js và FFmpeg cần sẵn có và Playwright cần cho phần trình duyệt của các bộ cũ.

## Schema và giao dịch

- [Baseline](../../backend/db/postgres/001_schema_7.sql) ánh xạ 25 bảng nghiệp vụ SQLite schema 7, giữ khóa ngoại, check, unique và index gồm partial unique. `kh_order` giữ thứ tự rowid SQLite và không được trả trên API. PostgreSQL dùng identity `BIGINT` và `BYTEA` cho dữ liệu nén.
- Nội dung JSON cũ giữ dạng TEXT có kiểm tra `IS JSON` để so sánh chính xác chuỗi, phiên bản và checksum. Adapter ánh xạ phép đọc/ghi JSON xuất hiện trong truy vấn hiện có. Timestamp lịch sử giữ nguyên chuỗi ISO UTC mà ứng dụng đang ghi để tránh đổi dữ liệu trong snapshot. Bảng quản lý schema, chủ sở hữu và chuyển dữ liệu dùng `TIMESTAMPTZ` cho trường mới.
- [Ownership](../../backend/db/postgres/002_project_ownership.sql) thêm `app_users` và FK `projects.owner_user_id` nullable. Không tạo tài khoản, không gán dữ liệu cũ và chưa bật RLS.
- Migrations dùng advisory lock và checksum, chạy trong transaction. PostgreSQL giữ cùng connection cho một giao dịch qua AsyncLocalStorage. Các giao dịch ghi dùng advisory lock chung để bảo toàn thứ tự từng có trên SQLite. Job nền dùng lease, chống trùng theo token và deadline. Mô hình một tiến trình web/worker vẫn là giả định cục bộ, chưa xác minh đa instance.
- Dùng VAR/secret manager hoặc cấu hình dịch vụ cho thông số kết nối, tránh đưa DSN vào shell history hoặc log. Sử dụng `sslmode=verify-full`, xác minh CA và hostname. Dùng endpoint trực tiếp cho migration, dump và restore. Ứng dụng thử với pool nhỏ, không dùng trạng thái session qua transaction. Endpoint Neon pool được đánh giá sau bằng tải thật. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)

## Sao lưu PostgreSQL

Dùng `pg_dump --format=custom --no-owner --no-privileges` với thông tin kết nối do `PGSERVICE` hoặc biến `PG*` cung cấp an toàn. Khôi phục vào database trống bằng `pg_restore --single-transaction --exit-on-error --no-owner --no-privileges`. Kiểm đếm và đối chiếu checksum trước khi chuyển lưu lượng. Không dùng nút sao lưu SQLite cho PostgreSQL. Gói backup dự án nội bộ vẫn chạy trên cả hai DB khi media có trên filesystem.
