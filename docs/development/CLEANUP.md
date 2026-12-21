# Cấu trúc kho mã và kiểm thử ngoại tuyến

Trên nhánh Phase 14, `phase134-cloud` thử OpenAI và Kling qua HTTP giả, kiểm tra lịch sử Veo. [Phạm vi nghiệm thu](PHASE13_4_TESTING.md).

## Thay đổi 13.4.1

| Phân loại | Quyết định và căn cứ |
| --- | --- |
| KEEP | Giữ dữ liệu, media, demo, backup, lịch sử giao dịch và toàn bộ examples. Portfolio và các bài thử Mock dùng các trang công cụ cũ. Nhãn nhà cung cấp cũ còn trong import, export và bài thử tương thích. Giữ pg 8.23.1 cho backend/db/postgres.mjs. |
| DELETE | Bỏ màn hình kiểm thử văn bản và thẻ kết quả cũ, bộ tổng hợp Windows Speech, các khai báo, import và selector không dùng. Bỏ 13 bản FFmpeg trùng và 72 tệp tín hiệu tổng hợp WAV, SRT và JSON trong output. |
| MERGE | Gộp launcher thử vào Mo-ung-dung.cmd. Giữ xác nhận dự toán trong frontend/common/ai-ui.js. Đối soát trên Cài đặt. Gộp ba tài liệu cấu hình khóa vào [kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md) và hướng dẫn khởi động vào [luồng sử dụng](../user-guide/USER_FLOWS.md). |
| MOVE | Hai binary từ gốc vào tools/. Compose từ gốc vào docker/. Phân loại 114 tài liệu cũ, chuyển hai bản bối cảnh và tiến độ dài vào archive. [Mục lục](../README.md) tập hợp đường dẫn hiện tại. |
| REFACTOR | Server và các bài thử gọi chung [bộ tìm công cụ](../../backend/media-tools.mjs). Cài đặt truy vấn cả phí chưa rõ ngoài 100 dòng gần nhất và giữ khả năng xem lịch sử khi máy chủ cũ thiếu thao tác đối soát. |

Các bản FFmpeg thử trùng SHA-256 với tệp trong tools/. Tệp đồng bộ khớp từng byte với đầu ra tạo mới bằng [audio-sync](../../tests/audio-sync.mjs) cho short, trim, long và ntsc. Chỉ chọn tệp ngoài data, storage, bản sao lưu và nguồn mẫu. Đã đối chiếu đường dẫn với mã, kịch bản thử và kho thử liên quan. Tổng đã loại khỏi output là 1.499.476.860 byte. Không dùng mốc thời gian hoặc phần mở rộng làm căn cứ duy nhất.

Kho thử cũ có SQLite, WAL và media đi cùng được giữ cả bộ. Các ảnh chụp, log, báo cáo, ZIP, mock và bản phát hành chưa đủ bằng chứng để tái lập nguyên trạng cũng được giữ. Không xóa video rời. Khi cần giảm thêm dung lượng, kiểm tra từng kho và chứng từ liên quan trước khi quyết định lưu trữ.

## Cách kiểm thử

Chạy trên bản sao sạch có Node.js từ 22.16, FFmpeg, FFprobe và Chrome. Không sao chép .env, kho người dùng hay output. Cài phụ thuộc từ lockfile và đặt PW trỏ đến playwright-core đã cài nếu không có sẵn. Dùng TEMP, TMP và KH_HOME riêng. Đặt NODE_ENV=test và KH_TEXT_LIVE=0. Máy chủ thử dùng loopback, cổng riêng và khóa giả. Không chạy script thủ công có phí.

```powershell
node tests/phase1341.mjs
npm test
node tests/phase134-browser.mjs
node tests/phase134.mjs
node tests/phase134-large.mjs
node tests/phase14-legacy.mjs
node tests/phase14.mjs
node tests/phase134-cloud.mjs
npm run test:demo
node tests/portfolio.mjs
```

[Thiết lập PostgreSQL](POSTGRESQL_SETUP.md) dùng lệnh Compose từ gốc repo với --project-directory . để giữ thư mục dự án khi cấu hình chuyển vào docker/. Chỉ đặt KH_TEST_DATABASE_URL cho database thử riêng trên loopback.

## Kết quả trên Windows

| Phạm vi | Kết quả |
| --- | --- |
| Khởi động | phase1341 và local-launch đạt. CMD thật trên bản sao trong TEMP, SQLite 10, Live tắt, kiểm tra health và ready. Kiểm tra ưu tiên biến môi trường, tools/ và PATH. FFmpeg 7.1 và FFprobe bản 2023-02-13 chạy được. |
| Hồi quy | npm test đạt 16/16. Bao gồm di trú, xung đột, bản duyệt, QC, Timeline, âm thanh, phụ đề, từ chối giọng Windows, nhập nguồn và đồng bộ FPS phân số. |
| Luồng Local | guided-ui, phase134-browser, phase134, phase134-large và phase134-cloud đạt. Chrome mở dự án cũ, tạo, lưu, tải lại, nhập ảnh và MP3. Kiểm tra thứ tự ba video màu, 288 frame, tiếng, phụ đề, ZIP CapCut đầy đủ và thiếu cảnh, 30 WAV trong phim 120 giây và chia ZIP lớn. |
| Pipeline và media | phase11, phase1111, phase1111-eta, phase1111-recovery, phase1111-browser, phase12 và phase11 --media133 đạt. Mock 12, 30 và 300 giây tương ứng 288, 720 và 7.200 frame. Gói cũ 300 giây loại bảy WAV riêng theo giới hạn đóng gói. |
| Dữ liệu và quyền | phase091, phase131, phase132, phase1321, phase133 đạt trên kho tạm. Đối soát và phase134 chạy thêm trên PostgreSQL 17 trong RAM. Kiểm tra hủy, từ chối gửi trùng, bảo toàn nhà cung cấp và khoản phí cũ. |
| Công khai | test:demo và portfolio đạt. Docker build hai target demo và full-portfolio. Kiểm tra trong container không nối mạng, health và ready trả 200, Live tắt. Không có tools/, dữ liệu hay binary Windows trong image. |

Lần build Docker tắt mạng thiếu gói cài bằng apt. Lần chạy thử Demo đầu thiếu PUBLIC_ORIGIN. Đã build lại với phụ thuộc chuẩn của Dockerfile và đặt origin loopback cho container thử. Không thay cấu hình Render. Kết quả AI chỉ đến từ Mock và HTTP giả. Không xác minh quyền, chất lượng, phí thực hoặc môi trường công khai đang chạy.

## Lưu ý cho các lần thử sau

Chỉ sao chép nguồn theo danh sách tệp Git và thêm riêng công cụ, phụ thuộc cần thiết. Sao chép cả thư mục backend trong đợt đầu đã kèm một tệp cấu hình ẩn trong sáu bản sao TEMP. Đã dọn các bản sao và bổ sung bộ lọc tệp ẩn trong bài kiểm launcher. Cấu hình ứng dụng chỉ nạp .env ở gốc nguồn ngoài chế độ test. Tệp cấu hình gốc được bảo toàn, không đi vào Git hoặc image.
