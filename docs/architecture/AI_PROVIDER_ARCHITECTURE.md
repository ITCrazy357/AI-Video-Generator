# Kiến trúc AI Provider

Xem [phạm vi Cloud hiện hành](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [kế hoạch từng adapter media](MEDIA_AI_INTEGRATION_PLAN.md). Chỉ hiển thị quyền model cho đúng nhóm, provider và model vừa kiểm tra. Một model trong catalog có thể vẫn thiếu adapter hoặc giá.

Local gọi POST /pipeline với op story. Sau kiểm tra quyền Phase 04.1, story-gateway phân giải model và khớp dự toán với phiên, revision, đầu vào, giá cùng hạn mức. Worker tiếp nhận từng yêu cầu đã xác nhận, không giữ khóa trên đĩa. executeMetered và ledger giữ ngân sách và giành quyền gửi trong transaction. Khi mất kết nối, xử lý theo UNKNOWN, không tự gửi lại.

| Nhóm | Local | Khôi phục |
| --- | --- | --- |
| Kịch bản | OpenAI trực tiếp, JSON Schema | Kiểm tra cấu trúc, ghi revision mới, cần duyệt. |
| Ảnh | OpenAI Images, nhập ảnh hoặc tái sử dụng | Lưu nguồn Timeline, giữ ID ảnh đã duyệt. |
| Clip | Kling 3.0 qua API trực tiếp, nhập video hoặc chọn FFmpeg từ ảnh | Lưu mã Kling trong Ledger. Poll theo yêu cầu, kiểm tra media vào video_imports, thêm ID vào danh sách take từng clip. |
| Âm thanh | Nhập giọng, ghép WAV 48 kHz và phối nhạc | Thứ tự do người dùng xác nhận. Bảo toàn bản gốc. |

Pipeline 22 công đoạn tiếp tục phục vụ các lần chạy đã lưu và Demo. Bản dựng mới ghim sequence và dùng worker từ FINAL_RENDER. Lấy lời đọc và đóng gói CapCut độc lập với hàng đợi render. Mock chỉ dùng ở Demo và kiểm thử. Tài liệu từ các phase trước mô tả lịch sử triển khai.
