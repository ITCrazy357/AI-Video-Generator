# Phase 13.4.2 · Lưu khóa Windows và kiểm tra kết nối

Nhánh `codex/phase-13-4`, bắt đầu từ `bc531c0`. Chỉ commit local, chờ duyệt trước khi push, merge hoặc deploy.

- Qua video, lưu khóa lần nữa làm mất trạng thái đã xác minh. Bấm Live trước khi kiểm tra trả nhầm thông báo hết Token. Nút kiểm tra thiếu phản hồi rõ khi chạy lại. Local đã phân biệt các trạng thái, báo tiến độ, kết quả và giờ kiểm tra cho từng nhóm. Giữ Live khi lưu lại cùng khóa. Đổi khóa cần kiểm tra và bật Live lại.
- [Lưu khóa](docs/user-guide/AI_CONNECTION_MANAGEMENT.md) ghi DPAPI CurrentUser trực tiếp. Phiên giữ tham chiếu, chỉ giải mã khi cần, tách quyền hình ảnh và không giữ khóa mới nếu ghi thất bại. Giữ định dạng kho Windows cũ, chặn tệp DPAPI và tệp tạm trong Git và Docker. Launcher phân biệt phiên 13.4.2 với 13.4.
- Windows và SQLite tạm, Chrome trên bảy kích thước, khóa giả và HTTP giới hạn ở loopback. Hồi quy 16/16 trong đợt sửa. Đã chạy lại phase031, phase04_1, phase131, phase132, phase1321, phase133, phase134-cloud, phase134-browser, phase1341, local-launch, portfolio và test:demo sau khi hoàn thiện luồng kết nối. Các bộ trên, phase134 và phase11 --media133 đều đạt. Kiểm tra 401, 403, 429, giới hạn, lưu trùng, đổi khóa, mở sau khởi động lại, quên trên máy, lỗi kho và không tự gửi lại. Ảnh thử trong output/phase1342 ngoài Git.
- Chuyển phiên Local sau khi kiểm tra hàng đợi trống và sao lưu SQLite. Phiên 13.4.2 trả health và ready, Cloud và Live tắt, hai giao dịch UNKNOWN giữ nguyên. Không đọc khóa người dùng hoặc gọi AI thật. Chưa xác minh số dư, quyền hay khả năng tạo nội dung của tài khoản. Không đổi schema, không kiểm thử PostgreSQL trong đợt sửa này.

# Phase 13.4.1 · Dọn kho mã và cấu trúc

Nhánh `codex/phase-13-4`, bắt đầu từ `61b0d95`. Chỉ làm tại máy, chờ người dùng duyệt trước khi push hoặc deploy. [Lịch sử đến Phase 13.4](docs/archive/PROGRESS_01_13_4.md) · [Lộ trình](ROADMAP.md)

- Dùng một launcher Windows. Hai binary trong tools/ nằm ngoài Git và Docker. Server và kiểm thử dùng chung cách tìm lệnh. [PostgreSQL thử nghiệm](docs/development/POSTGRESQL_SETUP.md) dùng Compose trong docker/.
- Bỏ giao diện kiểm thử văn bản đã thay thế và Windows Speech. Giữ đối soát khi Live tắt, xác nhận chi phí, giọng ngoài, phụ đề, FFmpeg và bộ tư liệu CapCut. Lịch sử nhà cung cấp cũ chỉ phục vụ tương thích. Không đổi schema hay xóa các trang mà Portfolio và Mock đang dùng.
- Đã chuyển tài liệu theo [mục lục](docs/README.md). Giữ pg 8.23.1 cho PostgreSQL. Xóa 13 bản FFmpeg trùng và 72 tín hiệu kiểm thử đã tái tạo khớp SHA-256 trong output. Giữ kho thử có SQLite, backup, bằng chứng cũ, video chưa rõ nguồn và toàn bộ examples.
- [Phạm vi và kết quả kiểm thử](docs/development/CLEANUP.md) gồm hồi quy, Chrome, CMD, Docker, SQLite và PostgreSQL tạm. Chỉ dùng Mock hoặc HTTP giả. Không xác minh tài khoản, chi phí hoặc chất lượng AI thật.
- Hồi quy đạt 16/16. Đã kiểm cú pháp 191 module, phân tích 16 tệp CSS và kiểm tra 539 liên kết nội bộ. Docker Demo và Portfolio trả 200 ở health và ready. Kết quả chi tiết, kiểm kê và danh sách tệp đã xóa nằm tại output/phase1341 trên máy, ngoài Git.
