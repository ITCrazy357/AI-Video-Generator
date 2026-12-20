# Nghiệm thu Phase 11

Môi trường kiểm tra chính dùng Windows, Node.js 22.23.2, FFmpeg 7.1, SQLite và Chrome. Các ca có ghi dữ liệu dùng KH_HOME tạm. Live tắt. FFmpeg xử lý media thực tế, đầu vào AI là Mock hoặc nội dung nhập thủ công.

| Ca | Kết quả và phạm vi kiểm chứng |
| --- | --- |
| A | Brief qua 22 công đoạn, 12 giây tại 24 FPS, 288 frame, MP4 có AAC và phụ đề. |
| B | Sửa kịch bản trong lúc chờ duyệt, xác nhận kịch bản và storyboard, xuất đủ 288 frame. |
| C | Nhập TXT và ba clip, đi từng công đoạn, bỏ qua tạo kịch bản và xuất đủ 288 frame. |
| D | Video dọc 144 × 256, 30 giây ở 30 FPS, đủ 900 frame. |
| E | Video ngang 256 × 144, 300 giây ở 24 FPS, 50 shot, đủ 7.200 frame. |
| F | Dừng tiến trình lúc đã có checkpoint sản xuất, mở lại và chạy tới bàn giao. |
| G | Tạo lại một shot trên storyboard cũ, giữ 49 take. Sửa prompt shot 12 và duyệt revision mới, tái sử dụng 49 nguồn hình theo đường dẫn và SHA-256. |
| H | Thay nhạc, tạo bản mix riêng, giữ các take và SHA-256 nguồn hình. |
| I | Đã thử artifact thiếu, sai SHA-256, dependency vòng, rollback SQLite, lease hết hạn, ổ đĩa giả lập hết chỗ và FFmpeg thoát lỗi. Auto Repair chạy lại chuẩn hóa một lần trên cùng nguồn. Các ca provider Mock 429, tạm ngừng, video hỏng và timeout đã chạy ở cấp pipeline. Timeout vào UNKNOWN và chặn tự gửi lại. |
| J | Đã thử hai lần tạo cùng token, revision cũ, hủy, thử lại và tiếp tục sau tạm dừng. Hai tiến trình server cùng chạy trên một SQLite vẫn chỉ tạo một batch, ba take và một render job. |
| K | Pipeline từ chối Cloud. Chrome xác nhận thông báo chung, mở đúng trang cấu hình Text và giữ nguyên Brief. Bộ AI Access Control cũ kiểm tra thêm hết quota, lỗi kết nối và các trạng thái nhà cung cấp. |
| L | Demo đầy đủ chạy Mock 12 giây, kiểm chặn vượt 30 giây, từ chối Cloud, cô lập phiên và phân biệt xưởng chỉnh sửa. Demo rút gọn kiểm qua GUI. |
| M | Tạm dừng khi đã có batch video, sao lưu SQLite và media, khôi phục vào kho mới, đối chiếu SHA-256 và tiếp tục đúng batch. |
| N | Trình duyệt phát MP4, tải ZIP. Bài thử đọc lại ZIP, đối chiếu SHA-256 từng tệp với manifest và xác nhận SRT, WAV. |

Hồi quy Phase 01–09 đạt 16/16. Phase 09.1 SQLite và PostgreSQL 17, Phase 09.2, Phase 10 và Portfolio cục bộ đã chạy đạt. Kiểm PostgreSQL chuyển 29 bảng với dữ liệu pipeline và xuất video dọc đủ 900 frame. Docker build target full-portfolio đạt. Smoke Phase 09.4 hướng tới Render bị lỗi kết nối từ môi trường chạy. Kết quả này chưa xác minh bản đang chạy trên Render.

## Cách chạy lại

```
node tests/regression.mjs
node tests/phase091.mjs
node tests/phase092.mjs
node tests/phase10.mjs
node tests/portfolio.mjs
node tests/phase11.mjs
node tests/phase11.mjs --modes
node tests/phase11.mjs --vertical
node tests/phase11.mjs --long
node tests/phase11.mjs --failure
node tests/phase11.mjs --resources
node tests/phase11.mjs --workers
node tests/phase11.mjs --repair
node tests/phase11.mjs --providers
node tests/benchmark11.mjs
```

Bộ kiểm UI dùng Chrome và đường dẫn playwright-core trong biến PW. Dữ liệu và media thử được tạo trong thư mục riêng. KH_PHASE11_REPORT cho phép lưu đường dẫn đầu ra mẫu.

## Benchmark

Bảng ghi median / p95, đơn vị ms, bảy lượt mỗi cỡ đồ thị. SSE đo từ gửi lệnh đến nhận sự kiện trong harness. Query đo đọc 22 dòng công đoạn SQLite. Cỡ 10–500 thay đổi độ sâu đồ thị shot tổng hợp và Brief, không phát sinh media. RSS và CPU ghi từ tiến trình client test, không đại diện mức dùng toàn dịch vụ.

| Shot | Khởi tạo | Dependency | Query | Dashboard | Lập lịch | SSE |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 6,99 / 15,03 | 0,04 / 0,30 | 0,22 / 17,68 | 6,21 / 10,08 | 31,00 / 49,08 | 24,33 / 25,98 |
| 50 | 6,10 / 21,31 | 0,09 / 0,21 | 0,22 / 0,28 | 4,11 / 9,91 | 30,80 / 34,11 | 22,95 / 27,30 |
| 100 | 6,58 / 21,35 | 0,14 / 0,22 | 0,21 / 0,23 | 3,67 / 11,19 | 30,27 / 34,49 | 22,84 / 26,60 |
| 500 | 6,19 / 18,94 | 0,58 / 0,87 | 0,20 / 0,32 | 9,32 / 13,56 | 30,65 / 34,80 | 24,04 / 27,81 |

Media thực tế, mỗi cấu hình một lượt trong lần đo này.

| Video | Toàn pipeline | Render | Kiểm chứng | MP4 |
| --- | ---: | ---: | ---: | ---: |
| Dọc 30 giây, 6 shot | 24,89 s | 1,88 s | 0,49 s | 179.237 byte |
| Ngang 5 phút, 50 shot | 108,95 s | 19,47 s | 1,92 s | 1.017.460 byte |

Số đo bao gồm job con FFmpeg và thời gian chờ polling. Chưa đo median hoặc p95 cho render thực tế hay phục hồi toàn kho. Chưa lấy số 500 shot để suy ra năng lực render.

Portfolio Docker với giới hạn 512 MiB và 0,1 CPU xuất video 12 giây, 288 frame trong 75,23 giây ở lượt đo có số liệu cgroup. Peak của container là 99.848.192 byte, dùng 7.565.488 micro giây CPU từ lúc khởi động và kho phiên tạm chiếm 9.906.696 byte. Kết quả đo một phiên Docker cục bộ.

## Phase 11.11

| Nhóm | Bằng chứng |
| --- | --- |
| Đầu vào và ETA | Kiểm preflight, dùng lại take của storyboard, rough cut, âm thanh, SRT, mix clip nhập và Mock. Kiểm dự phòng khi chưa có dữ liệu lịch sử, ETA theo mẫu, tốc độ và phân trang. |
| Recovery | Dừng thường bằng handler SIGTERM, force stop, khôi phục batch, lease hết hạn, worker song song, SQLite bận, tệp thiếu hoặc sai checksum, FFmpeg thoát lỗi và khôi phục toàn kho. |
| Trình duyệt | Chrome hai tab, reload và kết nối lại sau restart. Bản nháp đang nhập được giữ. Bảng tài nguyên chỉ mở ở Local. |
| Database | SQLite 009 và PostgreSQL 005. Migration 29 bảng. PostgreSQL 17 xuất đủ 900 frame và dùng index mới với truy vấn lease hết hạn. |
| Docker | Với 512 MiB và 0,1 CPU, Demo xuất đủ 288 frame trong 95,69 giây ở ca một phiên. Ca xác minh lại hai phiên Official và Demo đạt 82,03 giây, RAM đỉnh cgroup 460.787.712 byte, đồng thời đạt SSE, Range và cô lập dữ liệu. |
| Soak | 301 lần sản xuất trong 30 phút 11 giây có 34 lần restart. Ca song song chạy lại đạt 120 lần trong 5 phút 3 giây. Cả hai ca không có lần sản xuất lỗi. [Kết quả kiểm tải](SOAK_TEST_REPORT.md) |
| Render hiện tại | `/ready`, `/health` và `/preview` truy cập được. Video mẫu trả 206 cho Range 128–255. Health báo Live đã tắt. Đây là các kiểm tra chỉ đọc trên phiên bản đã có sẵn. |

Chạy `node tests/phase1111.mjs`, `node tests/phase1111-browser.mjs` và `node tests/phase1111-recovery.mjs` để lặp lại. [Benchmark SQL và media](../development/PERFORMANCE_OPTIMIZATION.md) · [Giới hạn hỗ trợ](TECHNICAL_DEBT.md)
