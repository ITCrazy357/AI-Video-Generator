# Tối ưu hiệu năng Phase 11.11

## Thay đổi truy vấn và xử lý media

Trước đây mỗi lượt worker đọc đến 40 run, sau đó tải công đoạn từng run để tìm việc. Lượt idle cũng lấy khóa ghi. Bộ lập lịch mới chọn ứng viên bằng SQL và kiểm tra lại trong transaction trước khi cấp lease. Khi công đoạn đã hoàn thành, worker đánh thức ngay công đoạn phụ thuộc. Các job con còn đang xử lý được đọc qua truy vấn progress ngắn.

SQLite 009 và PostgreSQL 005 thêm index cho run theo trạng thái, công đoạn đang giữ lease, lease hết hạn và lịch sử theo thứ tự ổn định. SQLite tái sử dụng một cache hữu hạn 128 statement. API danh sách nhận con trỏ theo ngày cập nhật và ID. Khi tạo run, 22 stage ghi theo lô trong cùng giao dịch.

ZIP xử lý theo luồng, kiểm CRC ở lần đọc và lần ghi. Kiểm SHA-256 được giữ. Đường dẫn gói toàn phần cố định theo run và generation, nên phục hồi có thể ghi lại đúng đích của cùng lần tạo gói. Gói tùy chọn có cùng nội dung ra cùng đường dẫn.

## Đo đối chứng SQLite

Chạy `node tests/benchmark1111.mjs` trên SQLite in-memory với 500 run, 11.000 stage và 33.000 sự kiện. Bỏ 20 lượt làm nóng, thống kê 100 lượt. Thời gian là ms, dạng median / p95.

| Query | Trước index | Sau index |
| --- | ---: | ---: |
| Tìm lease hết hạn | 0,019 / 0,037 | 0,002 / 0,005 |
| Nhật ký 160 sự kiện | 0,167 / 0,342 | 0,139 / 0,293 |
| Tìm công đoạn đủ điều kiện | 2,749 / 6,057 | 1,157 / 2,543 |

Trong dữ liệu thử, cách cũ dừng sau 40 run bận và bỏ sót run sẵn sàng. Truy vấn mới tìm được ứng viên ngoài 40 run đó. PostgreSQL 17 dùng Index Only Scan cho truy vấn lease hết hạn trong ca EXPLAIN đã chạy.

Đo HTTP 10/50/100/500 shot metadata bằng `node tests/benchmark11.mjs`. Các lệnh chạy dưới tải chung có độ biến thiên p95 cao. Số đo SQL biệt lập ở trên phù hợp hơn để xác nhận tác động của index. Tất cả số đo với 500 shot chỉ đại diện cho metadata.

## Đo video thực tế

Chạy `tests/benchmark1111-media.mjs` trên cùng máy Windows và cùng FFmpeg. Đối chứng dùng bản source đã sao lưu trước khi sửa. Mỗi phiên bản chạy ba lần từ Brief đến ZIP, với video 12 giây, 256 × 144, 24 FPS, 288 frame và một worker media.

| Chỉ số | Trước Phase 11.11 | Sau Phase 11.11 |
| --- | ---: | ---: |
| Toàn lượt chạy, median | 13,762 s | 6,779 s |
| Toàn lượt chạy, p95 trên ba lần | 13,844 s | 6,815 s |
| Kích thước MP4 | 44.605 byte | 44.605 byte |

Thời gian riêng của FFmpeg render dao động khoảng 0,47–0,94 giây. Phần giảm thời gian quan sát được chủ yếu nằm trong điều phối giữa các công đoạn. Hai bộ chạy tuần tự trong cùng phiên kiểm thử nên số liệu vẫn chịu ảnh hưởng của tải khác trên máy.
