# Kiểm thử tải kéo dài Phase 11.11

Bộ `tests/soak1111.mjs` tự tạo kho SQLite và media tạm, giữ Live tắt và dùng Mock. Mỗi lần chạy tạo dự án riêng, mở ba luồng SSE, kiểm token lặp, xuất clip 48 frame và xen các thao tác dừng, tiếp tục, hủy, thử lại. Ca tuần tự còn force stop backend và mở lại ở giữa công đoạn. Các lượt 10, 50, 100 và 500 shot trong bài đo này chỉ là ước tính metadata. Video thực tế trong soak là video ngắn.

## Ca song song

- 306 giây, hai dự án chạy chồng lấp, không restart. Hoàn thành 102 lần sản xuất, 0 lần lỗi. Ghi 94 lệnh điều khiển và 306 lượt mở SSE.
- RSS Node từ 69.275.648 lên 122.269.696 byte. Giá trị cuối cũng là mức cao nhất trong các mẫu thu được. Heap Node ở mẫu cuối là 15.796.224 byte. Đây là mức tăng quan sát trong 5 phút. Cần đo lâu hơn trên cùng một tiến trình để xác định xu hướng dài hạn.
- Cuối bài có 0 FFmpeg đang hoạt động, 0 SSE còn mở, một kết nối SQLite và hàng đợi rỗng. SQLite ghi 9.013 transaction ở tiến trình kiểm thử, 6 giao dịch vượt 100 ms và đỉnh quan sát 304 ms.

## Kết quả dài và xác minh sau sửa

| Ca | Thời gian | Hoàn tất | Lỗi | Lệnh điều khiển | Restart | SSE đã mở | RSS đỉnh đã lấy mẫu |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Tuần tự có force stop | 30 phút 11 giây | 301 | 0 | 272 | 34 | 903 | 106,3 MiB |
| Song song, chạy lại sau sửa | 5 phút 3 giây | 120 | 0 | 108 | 0 | 360 | 123,8 MiB |

Thời gian run median / p95 lần lượt là 3,72 / 12,84 giây và 3,75 / 7,64 giây. Độ trễ tới công đoạn đầu median / p95 là 40 / 56 ms và 49 / 401 ms. Cả hai ca kết thúc với 0 FFmpeg do tiến trình giám sát, 0 kết nối SSE và hàng đợi rỗng. Ca có force stop còn một tệp tạm trong phạm vi đã quét, 18.343 byte. Ca song song chạy lại không còn tệp tạm trong phạm vi đó.

RSS ca song song chạy lại từ 66,3 lên 120,2 MiB. Heap cao nhất lấy mẫu là 39,0 MiB và heap cuối 20,8 MiB. Ca 30 phút có 34 lần restart nên không đánh giá được mức tăng RSS của một tiến trình chạy liền 30 phút. Số tài nguyên hoạt động của Node đạt tối đa 9 và 12 ở hai ca, không bao gồm kiểm kê mọi file handle cấp hệ điều hành.

## Cách chạy lại

PowerShell dùng kho tạm tự chọn. Có thể đặt `TEMP` và `TMP` sang thư mục thử còn đủ dung lượng trước khi mở Node.

```powershell
$env:KH_SOAK_MINUTES = '30'
node tests/soak1111.mjs
$env:KH_SOAK_MINUTES = '5'
$env:KH_SOAK_WIDTH = '2'
$env:KH_SOAK_RESTART = '0'
node tests/soak1111.mjs
```

Nhật ký từng mẫu gồm thời gian, RSS, heap, CPU Node, số tài nguyên Node, tổng hợp queue, FFmpeg, SSE, database, dung lượng và số tệp tạm. Khi có hơn 2.500 mục, số liệu dung lượng kho là kết quả lấy mẫu.
