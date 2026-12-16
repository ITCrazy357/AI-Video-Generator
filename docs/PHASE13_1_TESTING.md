# Kiểm thử Phase 13.1

Chạy từ kho riêng với Live tắt. PostgreSQL chỉ lắng nghe loopback và phải là database kiểm thử riêng. `PW` có thể trỏ tới module Playwright cục bộ.

```powershell
npm test
node tests/phase091.mjs
node tests/phase092.mjs
node tests/portfolio.mjs
node tests/phase10.mjs
node tests/phase11.mjs
node tests/phase1111.mjs
node tests/phase1111-browser.mjs
node tests/phase1111-recovery.mjs
node tests/phase12.mjs
node tests/phase131.mjs
node tests/phase131.mjs --ledger-only
```

Dùng `KH_TEST_DATABASE_URL` trỏ đến PostgreSQL loopback riêng cho `--ledger-only`. Dùng `KH_PHASE091_PG_URL` cho bài transfer từ SQLite. Các biến này là cấu hình fixture, không đưa giá trị vào repository.

| Nhóm | Bằng chứng |
| --- | --- |
| Quyền và catalog | Tách định danh model theo đường truy cập, chọn đúng thứ tự ưu tiên, không rơi sang chế độ khác, chặn gửi key qua route danh mục. |
| Dự toán | Bảy mốc 12 giây đến 30 phút, đối chiếu độc lập bằng tiền nguyên. Giữ trạng thái giá thiếu và báo giá chỉ có output. |
| Ngân sách và ledger | SQLite và PostgreSQL. Hai worker, transaction rollback, ngừng sau claim, request trùng, hoàn tiền và trạng thái UNKNOWN. |
| Provider giả | HTTP loopback và dữ liệu giả. Ghi chi phí một lần khi thành công, giữ ngân sách khi đứt kết nối. Các lỗi adapter text/video cũ chạy trong hồi quy tương ứng. |
| Pipeline thật với nguồn Mock | Project tạm, FFmpeg tạo MP4 12 giây, 24 fps và kiểm đủ 288 frame. Nhật ký Mock có chi phí API 0. |
| UI | Chrome 1536 px và 390 px, mở chi tiết model, chạy dự toán, kiểm cuộn ngang. |
| Portfolio | Cách ly session, catalog Mock, ước tính fixture và giới hạn các route quản trị. |

Kiểm tra tài khoản, giá hóa đơn thực, polling/cancel Cloud của các adapter mới, callback của nhà cung cấp và chất lượng AI cần nghiệm thu riêng. Bằng chứng chạy thật, ảnh và bản sao ở `output/phase131/`, được loại trừ khỏi Git. [Bàn giao](PHASE13_1_HANDOFF.md)
