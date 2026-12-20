# Quy tắc làm việc với Khung Hình

Đọc [bối cảnh](PROJECT_CONTEXT.md), [lộ trình](ROADMAP.md) và [tiến độ](PROGRESS.md) trước khi sửa. Kiểm tra nhánh, mã và môi trường hiện tại. Tra cứu [mục lục](docs/README.md) theo phạm vi thay đổi. Tài liệu archive mô tả lịch sử. Ưu tiên yêu cầu mới nhất của người dùng.

- Giao tiếp bằng tiếng Việt. Phản biện bằng dữ kiện, tách quan sát khỏi suy luận và hỏi khi thiếu thông tin quyết định. Hoàn thành từng phase, tránh viết lại kiến trúc hoặc mở rộng sang SaaS, tài khoản và thanh toán.
- Giữ URL cũ, bản đã duyệt, thuộc tính khóa, dữ liệu nhập, khả năng mở dự án cũ và đường khôi phục. Không gắn cứng nhân vật, thể loại hay phong cách vào logic chung.
- Không xóa, reset hoặc ghi đè dữ liệu, database, media, backup, lịch sử phí, demo, output, localStorage hay thông tin xác thực của người dùng. Dùng kho, hồ sơ trình duyệt và cổng tạm riêng khi kiểm thử. Không dùng git clean -fdx.

## Sản phẩm và dữ liệu

- Local chỉ trên loopback. Kiểm tra Host, Origin, giới hạn yêu cầu, allowlist đường dẫn và Range. Demo và Portfolio mặc định từ chối route, chỉ phát mẫu được phép, giới hạn tài nguyên và giữ tiền tố phiên. Không cho khách lưu khóa hoặc gọi Cloud.
- Giữ ba mục Dự án, Tạo video, Cài đặt và [bốn bước](docs/user-guide/USER_FLOWS.md). Giữ trọn lời, dùng giọng nhập ngoài. Tải lời đọc và tư liệu CapCut độc lập với dựng phim. MP4 qua worker, truyền đối số FFmpeg riêng và kiểm tra đầu ra.
- Đọc [kiến trúc](docs/architecture/ARCHITECTURE.md), [database](docs/architecture/DATABASE.md), [API](docs/architecture/API.md) và [sao lưu](docs/user-guide/BACKUP_RECOVERY.md) trước khi thay lưu trữ hoặc API. Thêm migration tuần tự có checksum, thử mở lại, kiểm tra phục hồi. Không sửa migration đã áp dụng, không gán chủ sở hữu dữ liệu cũ.
- Giữ chuỗi Script → Scene → Shot → Asset → Storyboard duyệt → Manifest → Production → QC → Timeline. Kiểm tra schema, nguồn cùng dự án, version, rev/seq và xung đột 409. Khi đổi schema kịch bản, cập nhật [JSON](docs/architecture/script-schemas.json). Giữ snapshot, lease, token và hash khi lấy việc, công bố media hoặc phục hồi. Không cộng Mock vào điểm QC, không dùng thời gian chờ duyệt để tính ETA.
- Đọc [Pipeline](docs/architecture/PIPELINE_ARCHITECTURE.md), [trạng thái](docs/architecture/PIPELINE_STATE_MACHINE.md), [phục hồi](docs/architecture/PIPELINE_RECOVERY.md), [Timeline](docs/user-guide/TIMELINE_EDITOR.md) và [âm thanh](docs/user-guide/AUDIO_WORKSPACE.md) khi sửa module liên quan. Dùng frame nguyên, FPS phân số, mẫu 48 kHz từ mốc tuyệt đối. Đo cả WAV và MP4 giải mã. Không lưu PCM trong document.

## Quyền AI

- Chỉ OpenAI trực tiếp cho văn bản và ảnh, Kling AI trực tiếp cho video. Không khôi phục đường gọi cũ. Giữ lịch sử và bản ghi nhớ cũ. Không tự tìm khóa, bật Live, tải model, nạp tiền hoặc thử tài khoản thật. Cần yêu cầu riêng trước mọi thử nghiệm có phí.
- Đọc [kết nối](docs/user-guide/AI_CONNECTION_MANAGEMENT.md), [hợp đồng](docs/architecture/MEDIA_AI_INTEGRATION_PLAN.md), [ngân sách](docs/architecture/BUDGET_CONTROL.md) và [đối soát](docs/architecture/BILLING_RECONCILIATION.md). Local ghi riêng khóa OpenAI và Kling bằng Windows DPAPI CurrentUser khi người dùng bấm Lưu khóa. Không lưu khóa rõ theo phiên hoặc chuyển sang RAM khi ghi lỗi. Chỉ mở bản lưu khi người dùng chọn. Không ghi bí mật, header hoặc phản hồi thô vào mã, log, Git, ảnh, trace, JSON, backup hay web storage.
- Dùng shared/ai-contract.mjs, frontend/common/ai-ui.js và guard backend/access.mjs trước khi ghi hoặc gửi. Không tin quyền frontend. Giữ nháp, thông báo tập trung, phân biệt quota và tần suất. Không ẩn chức năng vì thiếu khóa. Thủ công không cần API. Chỉ dùng Mock có nhãn khi được chọn.
- Ghim model, chế độ, phiên bản giá, token và revision. Xem trước dữ liệu và xác nhận từng dự toán. Giữ ngân sách và quyền gửi trong transaction. Không chuyển provider, tự retry hoặc giải phóng khoản UNKNOWN khi thiếu bằng chứng. Phân biệt lỗi nội dung với phí thực.

## Kiểm thử và bàn giao

- Theo [hướng dẫn kiểm thử](docs/development/CLEANUP.md) và [nghiệm thu 13.4](docs/development/PHASE13_4_TESTING.md). Kiểm cú pháp, chạy npm test và các bộ liên quan trên bản sao tạm với KH_TEXT_LIVE=0. Dùng khóa giả, HTTP loopback có chặn mạng, không chạy test bằng wildcard. Kiểm PostgreSQL bằng database riêng trên loopback. Xem ảnh thực khi đổi giao diện. Không suy ra chất lượng AI từ Mock.
- Cập nhật PROGRESS.md sau mỗi đợt, cùng bối cảnh và lộ trình khi thay đổi. Nêu đầu vào, kết quả, lỗi và giới hạn. Giữ binary, dữ liệu riêng, phim thử và bằng chứng ngoài Git.
- Khi hoàn tất và kiểm thử đạt, mặc định commit đúng phạm vi. Chỉ push khi chỉ dẫn hiện tại cho phép, rà bí mật và tệp thử trước, dùng fast-forward đến origin/main hoặc nhánh cùng tên rồi xác minh. **Nhánh Phase 13.4 và các bản vá chỉ commit local, chưa push, merge hoặc deploy Render cho đến khi người dùng duyệt.**
