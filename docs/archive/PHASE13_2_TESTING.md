# Kiểm thử Phase 13.2

Chạy `node tests/phase132.mjs` từ kho kiểm thử độc lập. Harness cài transport chặn mọi cuộc gọi thực và chuyển adapter sang HTTP giả trên loopback. Dùng Chrome và biến `PW` khi kiểm thử giao diện. Bài PostgreSQL dùng database tạm riêng, lắng nghe loopback. Đối chiếu kết quả chạy thực trong [PROGRESS](PROGRESS_01_13_4.md).

Hợp đồng gồm kết nối có chủ đích, trạng thái Live theo phiên, quote/nonce/revision, Structured Outputs, ngân sách, giữ phí khi chưa biết, phản hồi có phí dù sai JSON, chống trùng và xử lý timeout. Hồi quy đủ chức năng Offline và Portfolio. Kết quả này dùng để nghiệm thu triển khai ngoại tuyến. Mọi kết nối tài khoản, hóa đơn và chất lượng đầu ra thật cần kiểm riêng.

## Phase 13.2.1 · Kiểm thử gián đoạn

Chạy trên bản sao mã nguồn độc lập có demo công khai, FFmpeg và các thư viện kiểm thử sẵn có. Các bộ cũ có thể ghi tệp trong `examples/` và `output/` của bản sao. Đặt `PW` đến playwright-core để chạy cả giao diện Chrome. Giữ Live tắt ở tiến trình chính. Chỉ harness có bộ chuyển hướng HTTP giả mới thử kết nối văn bản.

1. Chạy `node tests/phase1321.mjs` với kho tạm. Bài thử tự tạo các tiến trình con thoát tại thời điểm chưa commit, ngay sau khi giữ ngân sách theo cách cũ, sau khi nhận quyền gửi và khi đang xác thực kết quả giả. Đối chiếu ngân sách, trạng thái sau khởi động lại và số lượt gọi adapter. Mốc quét sau khởi động sớm được mô phỏng bằng thời điểm hết hạn.
2. Chạy `node tests/phase131.mjs` và `node tests/phase132.mjs`. Kiểm tra trùng token, giới hạn đồng thời, mất phản hồi, chứng từ trùng, sai dự án, kết nối theo phiên và trường hợp đã có mã giao dịch. Dùng SQLite trước. Khi chạy lại với PostgreSQL, cấp database trống riêng trên loopback cho từng bộ. Phase 13.1 và 13.2.1 dùng `KH_TEST_DATABASE_URL`, Phase 13.2 dùng `KH_PHASE132_PG_URL`.
3. Chạy `node tests/regression.mjs` và các bộ riêng `tests/portfolio.mjs`, `tests/phase092.mjs`, `tests/guided-ui.mjs`, `tests/local-launch.mjs`, `tests/phase11.mjs`, `tests/phase12.mjs`. Không chạy script Live thủ công.
