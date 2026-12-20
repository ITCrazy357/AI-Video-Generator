# Phase 13.3 · Kiểm thử và bàn giao ngày 20/12/2026

## Điều kiện

Windows, Node 22.23.2, FFmpeg 7.1, Chrome hồ sơ tạm và Playwright đã có sẵn. Dùng bản sao mã trong TEMP, cổng loopback động, KH_HOME do từng harness tạo. SQLite 10 và cụm PostgreSQL 18 tạm trên loopback với database mới cho từng suite, migration 006. Dùng PostgreSQL bản cài sẵn vì không có Docker hoạt động. Không chạy script Live, không dùng khóa thật, không phát sinh phí AI.

Dùng Node có node:sqlite và backup, đặt PW tới playwright-core có sẵn, đặt KH_TEXT_LIVE=0. Chạy đích danh các script bên dưới từ bản sao chứa demo và FFmpeg. Chỉ dùng KH_TEST_DATABASE_URL, KH_PHASE091_PG_URL và KH_PHASE132_PG_URL khi trỏ đúng database thử biệt lập dạng kh_test_<tên> trên loopback, mỗi lần chạy dùng một database rỗng mới. Không đặt URL tài khoản thật. Trong harness tích hợp, tests/loopback-only.mjs cài chặn fetch trước khi khởi động ứng dụng, chỉ chuyển tiếp tới HTTP giả tại 127.0.0.1.

## Kết quả đã quan sát

| Thực hiện với Node | Kết quả |
| --- | --- |
| tests/regression.mjs | 16/16 nhóm Phase 01–09, 564 giây. Gồm 03.1, 04.1, kiểm tra media và khôi phục Timeline. |
| tests/phase091.mjs, tests/phase092.mjs | Đạt. Rollback, so khớp 32 bảng khi chuyển dữ liệu, phục hồi, kiểm tra Demo, Range và giới hạn request. |
| tests/phase10.mjs, tests/phase11.mjs | Đạt. H.264, HEVC, hủy, resume, gói ZIP và phục hồi từ bản sao. |
| tests/phase1111.mjs, tests/phase1111-eta.mjs, tests/phase1111-recovery.mjs, tests/phase1111-browser.mjs | Đạt. Nhập tài sản, ETA, SIGTERM trên máy chủ thử, SSE, hai tab, giữ nháp và kết nối lại. |
| tests/phase12.mjs, tests/guided-ui.mjs, tests/local-launch.mjs, tests/portfolio.mjs | Đạt. Dashboard, trình tự 22 bước, điều hướng, từ chối dịch vụ khác ở cổng thử, cách ly guest, Official và Demo. |
| tests/phase131.mjs, tests/phase132.mjs, tests/phase1321.mjs | Đạt trên cả hai database. Kiểm tra giá, trần, quyền gửi một lần, xung đột, mất phản hồi, trả phí không có nội dung hợp lệ, rollback, UNKNOWN, chứng từ và khóa cảnh. |
| tests/phase133.mjs | Đạt trên cả hai database. Gọi tests/phase132.mjs --connections để tái sử dụng fixture. Kiểm tra mã xác nhận, provider sai, không tự ghi nhớ, DPAPI CurrentUser thật với chuỗi giả, bỏ và khôi phục khóa, trường hợp mất kho Windows, bật tắt Cloud, trình duyệt tải lại, hai tab và restart backend. Không có POST tạo nội dung tự động. Đúng hai POST giả sau xác nhận. |
| tests/phase031.mjs, tests/phase04_1.mjs | Đạt khi chạy lại sau sửa. Kiểm tra lỗi khóa, hết hạn mức, tần suất, model thiếu quyền, mất kết nối, không gửi lại, quay về bản nháp. Điều chỉnh test popup vì Chrome có thể đóng trang ngay trong click. |

Quét phản hồi, log, tệp test SQLite, browser storage, blob DPAPI và 35 bảng PostgreSQL công khai của database thử không thấy giá trị khóa giả đã kiểm. Kiểm tra này không chứng minh khả năng chống mọi chương trình chạy cùng quyền Windows. Không thu thập khóa hoặc trace của phiên thật.

Chrome kiểm tra kết nối, ba thẻ ý tưởng và kịch bản ở 1920×1080, 1536×864, 1366×768, 1024×768, 768×1024, 390×844 và 360×800. Không ghi nhận lỗi JavaScript, tràn ngang hay điều khiển vượt chiều ngang trang trong các ca này. Dùng Enter, Esc, hủy xem trước, sửa và lưu ý tưởng, kiểm nội dung lựa chọn trong yêu cầu kịch bản giả, lời thoại, lời dẫn, liên kết dự án, mở lại và chuyển sang thư viện. Kiểm tra bằng mắt ảnh desktop và mobile. Chưa thử mọi tổ hợp bàn phím, tỉ lệ zoom và thiết bị vật lý.

## Dựng Mock bằng tests/phase11.mjs --media133

Đầu vào 16:9, 256×144, 24 fps, voice Mock, bật phụ đề và hai worker. Đếm toàn bộ frame giải mã bằng FFmpeg. So sánh nửa trên của khung hình giữa từng shot với tất cả nguồn sau khi thu nhỏ và chuyển xám. Đối chiếu ID theo kế hoạch, kiểm SHA-256, âm thanh khác im lặng, cờ burn, SRT và WAV trong ZIP. Không dùng nhận dạng chữ trên từng frame. Bộ Phase 09 kiểm riêng pixel trên biên thời gian phụ đề.

| Mục tiêu | Frame | Shot khớp duy nhất | Âm thanh giải mã | Thời gian cả dựng và kiểm |
| --- | ---: | ---: | ---: | ---: |
| 12 giây | 288 | 3/3 | 12,01075 giây | 13,180 giây |
| 30 giây | 720 | 6/6 | 30,016 giây | 24,758 giây |
| 300 giây | 7.200 | 50/50 | 300,01075 giây | 218,801 giây |

Lần đầu phim dài hoàn tất MP4 nhưng bảy WAV riêng cùng bản phối làm ZIP vượt 240 MiB. Sau sửa, gói tự động giữ master, MP4 và phụ đề, ghi tên bảy WAV ngoài ZIP. Không xóa bản nguồn hay tăng giới hạn. Chạy lại cả ba phim đạt. Độ dài PCM giải mã lệch dưới 0,05 giây. Mỗi số đo là một lần chạy, có tải kiểm thử khác trên máy.

## Bàn giao

- Bằng chứng cục bộ ngoài Git ở `output/phase133/` gồm sáu ảnh, ba phim Mock, `ffmpeg.json` và `tests.txt`. Không dùng các mẫu để kết luận về chất lượng Cloud.
- Trước đổi phiên, xác minh tiến trình, hàng đợi và dữ liệu SQLite chỉ đọc. Bản sao trước đợt làm việc toàn vẹn, chín dự án, hai giao dịch UNKNOWN. Không thay schema, không xóa giao dịch hoặc đổi trạng thái duyệt.
- [Kết nối và cách thu hồi](../user-guide/AI_CONNECTION_MANAGEMENT.md) · [Kế hoạch media](../architecture/MEDIA_AI_INTEGRATION_PLAN.md). Kiểm thử thật có hạn mức, kiểm chứng hóa đơn và các adapter media còn mở. Chưa nghiệm thu Phase 14 hay triển khai Render.
