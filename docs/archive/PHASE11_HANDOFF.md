# Bàn giao Phase 11

Xưởng sản xuất tự động đã chạy xuyên suốt trên Local và Demo đầy đủ với Brief, 22 công đoạn lưu trạng thái, ba chế độ điều phối, các điểm duyệt, lịch sử và gói bàn giao. Video mẫu **Bình minh qua thung lũng** dài 12 giây, 640 × 360, 24 FPS, 288 frame, H.264, AAC stereo 48 kHz và phụ đề tiếng Việt. Ý tưởng và lời đọc dùng Mock. Ba clip đầu vào là media mẫu, còn chuẩn hóa, phối âm, phụ đề và xuất video chạy thật bằng FFmpeg.

## Mã nguồn và dữ liệu

| Vị trí | Phần bàn giao |
| --- | --- |
| [backend/pipeline](../../backend/pipeline) và [shared/pipeline.mjs](../../shared/pipeline.mjs) | Brief, điều phối, adapter theo công đoạn, phiên bản, lease, fingerprint và gói ZIP. |
| [frontend/local/pipeline](../../frontend/local/pipeline) và [frontend/demo](../../frontend/demo) | Biểu mẫu, giám sát SSE, mẫu cấu hình, tiến độ demo và chức năng bàn giao. |
| [SQLite 008](../../backend/migrations/008.sql) và [PostgreSQL 004](../../backend/db/postgres/004_pipeline.sql) | Bảng lần sản xuất, công đoạn, nhật ký và mẫu. |
| [scripts/pipeline-backup.mjs](../../scripts/pipeline-backup.mjs) | Bản sao toàn kho SQLite và media, kiểm SHA-256, phục hồi sang nơi riêng. |
| [tests/phase11.mjs](../../tests/phase11.mjs) và [tests/benchmark11.mjs](../../tests/benchmark11.mjs) | Kiểm thử chức năng, lỗi có chủ đích, tranh lease và benchmark. |

Thay đổi tích hợp nằm ở entrypoint, bộ định tuyến Local và Portfolio, bộ lập lịch video, giọng đọc, bộ kết xuất Timeline và dữ liệu migration. Phần xử lý mới dùng tiếp phiên bản, cấu hình duyệt và hàng đợi của các xưởng hiện hành. [Kiến trúc chi tiết](../architecture/PIPELINE_ARCHITECTURE.md)

## Kiểm chứng trước bàn giao

- Full Auto, Semi Auto có chỉnh sửa kịch bản và hai điểm duyệt, Manual nhập TXT và ba MP4 đều xuất đủ 288 frame.
- Luồng dọc xuất đủ 900 frame trong 30 giây. Luồng 5 phút xuất đủ 7.200 frame từ 50 shot. Sửa prompt shot 12 và duyệt storyboard mới giữ 49 nguồn còn lại có cùng SHA-256.
- Dừng backend và khôi phục lần sản xuất. Bản sao một lần chạy đang tạm dừng được mở tại kho mới rồi tiếp tục đúng batch. Thử thêm lỗi ổ đĩa, lỗi FFmpeg, SQLite rollback, lease hết hạn và hai worker cùng làm việc.
- Chrome desktop và mobile phát MP4, kiểm SHA-256 ZIP. Có thể chọn riêng phụ đề để xuất ZIP. Quyền AI thiếu cấu hình mở đúng nhóm Text và giữ nguyên Brief.
- Hồi quy Phase 01–09 đạt 16/16. Hồi quy Phase 10, PostgreSQL 17 cục bộ, migration 29 bảng và Portfolio cục bộ đạt. Docker chạy được video đủ 288 frame ở giới hạn 512 MiB và 0,1 CPU. [Kết quả từng nhóm và benchmark](PHASE11_TESTING.md)

## Giới hạn nghiệm thu

- Các provider Cloud của pipeline vẫn đóng. Mock không đánh giá chất lượng AI thực tế. Chi phí API là 0.
- Pipeline tự thử lại chuẩn hóa kỹ thuật an toàn khi bật cấu hình. Lỗi media cần xem thông báo và có thể phải chọn hoặc nhập lại nguồn bằng công cụ hiện có.
- Điều phối chính hỗ trợ đầu vào ở mốc Brief, kịch bản, storyboard và Timeline. Giao diện ước tính thời gian của công đoạn đang chạy khi có đủ tiến độ. Các đường đi tùy ý từ artifact trung gian, ETA toàn pipeline và thống kê tài nguyên theo shot chưa có.
- Kết quả Docker chỉ đại diện cho mẫu đã đo. Smoke kiểm phiên bản Render từ môi trường này chưa xác minh được do lỗi kết nối.
- Phase 12 có thể tập trung vào bảng duyệt chung, trạng thái QC theo shot và điều hướng quay lại đúng công đoạn sau khi chỉnh sửa.

Mở [hướng dẫn sử dụng](AUTOMATED_PRODUCTION.md) hoặc xem [tiến độ dự án](PROGRESS_01_13_4.md).

## Cập nhật Phase 11.11

Đã thêm phối hợp đầu vào trung gian, ETA dựa trên lịch sử, tài nguyên Local và phục hồi với kiểm tra lease trước khi công bố artifact. SQLite 009 và PostgreSQL 005 bổ sung index. Xem [kiểm thử cập nhật](PHASE11_TESTING.md), [số đo trước và sau](../development/PERFORMANCE_OPTIMIZATION.md) và [các giới hạn hiện hành](TECHNICAL_DEBT.md). Mục giới hạn phía trên ghi lại thời điểm bàn giao Phase 11.
