# Phase 13.4.1 · Dọn kho mã và cấu trúc

Nhánh `codex/phase-13-4`, bắt đầu từ `61b0d95`. Chỉ làm tại máy, chờ người dùng duyệt trước khi push hoặc deploy. [Lịch sử đến Phase 13.4](docs/archive/PROGRESS_01_13_4.md) · [Lộ trình](ROADMAP.md)

- Dùng một launcher Windows. Hai binary trong tools/ nằm ngoài Git và Docker. Server và kiểm thử dùng chung cách tìm lệnh. [PostgreSQL thử nghiệm](docs/development/POSTGRESQL_SETUP.md) dùng Compose trong docker/.
- Bỏ giao diện kiểm thử văn bản đã thay thế và Windows Speech. Giữ đối soát khi Live tắt, xác nhận chi phí, giọng ngoài, phụ đề, FFmpeg và bộ tư liệu CapCut. Lịch sử nhà cung cấp cũ chỉ phục vụ tương thích. Không đổi schema hay xóa các trang mà Portfolio và Mock đang dùng.
- Đã chuyển tài liệu theo [mục lục](docs/README.md). Giữ pg 8.23.1 cho PostgreSQL. Xóa 13 bản FFmpeg trùng và 72 tín hiệu kiểm thử đã tái tạo khớp SHA-256 trong output. Giữ kho thử có SQLite, backup, bằng chứng cũ, video chưa rõ nguồn và toàn bộ examples.
- [Phạm vi và kết quả kiểm thử](docs/development/CLEANUP.md) gồm hồi quy, Chrome, CMD, Docker, SQLite và PostgreSQL tạm. Chỉ dùng Mock hoặc HTTP giả. Không xác minh tài khoản, chi phí hoặc chất lượng AI thật.
- Hồi quy đạt 16/16. Đã kiểm cú pháp 191 module, phân tích 16 tệp CSS và kiểm tra 539 liên kết nội bộ. Docker Demo và Portfolio trả 200 ở health và ready. Kết quả chi tiết, kiểm kê và danh sách tệp đã xóa nằm tại output/phase1341 trên máy, ngoài Git.
