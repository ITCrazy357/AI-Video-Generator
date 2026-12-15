# Kiểm thử Phase 12

## Thiết lập

Dùng Node.js 22.23.2, FFmpeg và Chrome trên Windows. Đặt `PW` trỏ đến playwright-core có sẵn. Các ca tương tác chạy app loopback bằng SQLite trong thư mục tạm, với Mock được chọn trong harness và Live tắt. Mã nguồn trước sửa lưu trong `output/phase12/backup/source-0cb3759.zip`. Bản sao SQLite tạo bằng API backup trực tuyến của SQLite và kiểm tra integrity, khóa ngoại.

## Bài thử

```powershell
node tests/regression.mjs
node tests/phase091.mjs
node tests/phase092.mjs
node tests/portfolio.mjs
node tests/phase10.mjs
node tests/phase11.mjs
node tests/phase1111.mjs
node tests/phase1111-browser.mjs
node tests/phase1111-recovery.mjs
node tests/phase12.mjs
node tests/benchmark05.mjs
```

Bộ Phase 12 kiểm tra Dashboard, tìm màn hình bằng bàn phím, giữ thiết lập khi chuyển bước, preflight, xác nhận duyệt qua nút thật, 22 công đoạn, tải ZIP và video giải mã được 288 frame trong 12 giây. Bài thử mở Timeline nhiều track, kiểm đổi kích thước bằng phím, tiến một frame, bảng âm thanh, tỷ lệ xuất và trả focus khi đóng menu mobile. Có thể đặt `KH_PHASE12_EVIDENCE` để lưu ảnh, video, ZIP và kết quả riêng.

Portfolio kiểm thử hai chế độ trong cùng hồ sơ Chrome, API chưa cấu hình, hướng dẫn 9 bước, dự án không ghi tự động trong tour, đầy phiên và chuyển sang bản rút gọn. Các case Phase 11.11 bao phủ hai tab, conflict, reconnect SSE và phục hồi.

## Bằng chứng giao diện

Ảnh được thu trên 11 trang với 10 viewport, từ 1920 × 1080 tới 360 × 800. Ảnh trước thay đổi có hai viewport đại diện. Bộ chính dùng dự án mẫu Local mặc định, cửa sổ Pipeline rỗng và các trang Portfolio, ảnh luồng riêng có dự án dài, đang chạy, chờ duyệt và hoàn tất. Xem ngay trong `output/phase12/{before,after,desktop,tablet,mobile,comparison,tests,benchmarks}`.

Các log lần chạy đầu được giữ để đối chiếu lỗi, gồm trạng thái Live bị ẩn, nút quản lý dự án chuyển vào menu, màu token và bộ chọn danh mục bị nghẽn bởi thanh bên mới. Kết quả cuối đọc từ log có hậu tố `release` hoặc bản chạy xác nhận nêu trong báo cáo.

Kiểm lỗi FFmpeg, rollback, hủy rồi thử lại, artifact thiếu và sai checksum qua `node tests/phase11.mjs --failure`. Ảnh lỗi Pipeline và video 404 dùng phản hồi thử được kiểm soát trong trình duyệt. Ảnh cửa sổ thiếu API dùng chính xưởng chỉnh sửa cục bộ. Kiểm tương phản bảy cặp token đạt từ 6,83:1 tới 16,63:1. Chưa chạy bộ kiểm độc lập trên mọi phần tử hoặc trình đọc màn hình thực.

## Kết quả bàn giao

| Nhóm | Kết quả |
| --- | --- |
| Hồi quy Phase 01–09 | 16/16, gồm 12 giây, 13 giây, 5 phút và FPS phân số |
| Phase 09.1, 09.2, 10, 11 và 11.11 | Đạt các lệnh được liệt kê trong lần chạy này. Phase 09.1 kiểm SQLite |
| Phase 12 | Đạt luồng từ Dashboard đến MP4 và ZIP qua giao diện. 288 frame giải mã, 12 giây, MP4 83.547 byte |
| Visual QA | 110 lượt chụp ở 10 viewport. Kiểm tự động các ảnh chính không phát hiện tràn ngang hoặc lỗi JavaScript |
| Docker | Build cả full-portfolio và demo. Chạy thêm smoke CPU giới hạn với hai phiên, SSE, Range và 288 frame |
| Dữ liệu người dùng | Sáu bản ghi dự án khớp dấu vân tay trước và sau. SQLite integrity hợp lệ và không có lỗi khóa ngoại |

Ứng dụng bàn giao chạy trên `http://127.0.0.1:4343` với bản thử độc lập. Portfolio cục bộ ở `http://127.0.0.1:4344/portfolio`. Sử dụng link ảnh, MP4 và ZIP trong `output/phase12` để xem lại trạng thái tại thời điểm kiểm thử.
