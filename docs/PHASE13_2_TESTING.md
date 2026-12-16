# Kiểm thử Phase 13.2

Chạy `node tests/phase132.mjs` từ kho kiểm thử độc lập. Harness cài transport chặn mọi cuộc gọi thực và chuyển adapter sang HTTP giả trên loopback. Dùng Chrome và biến `PW` khi kiểm thử giao diện. Bài PostgreSQL dùng database tạm riêng, lắng nghe loopback. Đối chiếu kết quả chạy thực trong [PROGRESS](../PROGRESS.md).

Hợp đồng gồm kết nối có chủ đích, trạng thái Live theo phiên, quote/nonce/revision, Structured Outputs, ngân sách, giữ phí khi chưa biết, phản hồi có phí dù sai JSON, chống trùng và xử lý timeout. Hồi quy đủ chức năng Offline và Portfolio. Kết quả này dùng để nghiệm thu triển khai ngoại tuyến. Mọi kết nối tài khoản, hóa đơn và chất lượng đầu ra thật cần kiểm riêng.
