> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Veo](../architecture/MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

> Tài liệu lịch sử Phase 03.1. Từ Phase 04 ứng dụng mặc định tắt kết nối thật. Hoãn các bước thử thật đến Phase 13.

# Kiểm thử AI thật có kiểm soát

Tất cả bài dưới đây **chưa chạy thật**. Dùng [hướng dẫn kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md) trước. Dữ liệu nằm trong [cases.json](../../examples/live/cases.json). Bài 01 đã có dự án riêng. Có thể nhập các tệp test-01.json, test-02.json, test-06.json hoặc test-07.json từ trang dựng bằng Mở JSON để tạo thêm dự án. Các tệp này chỉ điền chủ đề ban đầu. Cần chỉnh brief theo số giây và tùy chọn dưới đây. Bài 03–05 dùng lại kịch bản 02.

| Bài | Thiết lập và thao tác đơn | Tiêu chí | Chi phí thật |
| --- | --- | --- | --- |
| 01 | Test 01 • Ba ý tưởng hài. Chọn Tạo 3 ý tưởng | Đúng 3 hướng khác nhau, hook và cú chốt có thể quay, không lặp logline | Chưa chạy |
| 02 | Phim hài, 30 giây, hai vai, thoại có, dẫn không. Chọn Viết kịch bản | Đúng 3 cảnh, liên tục 0–30 giây, lời tự nhiên, có kết thúc | Chưa chạy |
| 03 | Chọn cảnh 2, Viết lại riêng cảnh. Dùng chỉ dẫn trong cases.json | Chỉ cảnh 2 thay đổi, giữ ID, thời lượng và các phần khác. Xem trước rồi quyết định | Chưa chạy |
| 04 | Khóa cảnh 1. Kiểm tra danh sách loại cảnh khóa, yêu cầu viết lại cảnh 2 | Cảnh khóa giữ nguyên hoàn toàn. Thao tác khóa cục bộ không có request AI | Chưa chạy |
| 05 | Đánh giá kịch bản sau bài 02 hoặc 04 | Điểm trong 0–100, nhận xét gắn ID đúng, có ví dụ, không tự sửa | Chưa chạy |
| 06 | Quảng cáo bình nước 20 giây, chọn Viết kịch bản | Có minh họa lợi ích, CTA phù hợp, không bịa số liệu hoặc chứng nhận | Chưa chạy |
| 07 | Giáo dục 45 giây, số vai 0, không thoại, bật lời dẫn. Chọn Viết kịch bản | Mô tả đúng sự ngưng tụ, có factChecks, kiểm chứng riêng trước xuất bản | Chưa chạy |

Sau từng bài, mở Cấu hình → Nhật ký sử dụng. Ghi lại revision, bước, model, thời gian, token và cost thực của từng lượt, kể cả lượt lỗi. Dòng chưa xác định không được tính thành 0. Chi phí tự lưu theo request trong SQLite, bảng trên là kế hoạch tĩnh. Dừng nếu có UNKNOWN, số dư không rõ hoặc chi phí không khớp Activity. Không chạy liên tiếp cả bảy bài.

## Script riêng tùy chọn cho Test 01

tests/live-openrouter.mjs không thuộc regression. Chưa chạy script này. Dùng giao diện trực tiếp là đủ. Script là phương án khác, tạo một dự án mới và mở Chrome có cửa sổ. Chỉ chạy khi được phép thử có phí. Cần máy chủ đang chạy, Node và playwright-core như trong PROGRESS.md.

~~~powershell
& $node tests/live-openrouter.mjs --manual-one
~~~

Nhập khóa trên Chrome. Sau khi kiểm tra, tự bấm bật Live, xác nhận trong terminal bằng CO. Tự bấm Tạo 3 ý tưởng và xác nhận lần nữa trong terminal. Không gõ khóa vào terminal. Script chờ tối đa 10 phút cho thao tác, kiểm tra đúng một lượt, in số liệu, ngắt kết nối và đóng Chrome. Không lặp nếu kết quả chưa rõ.

