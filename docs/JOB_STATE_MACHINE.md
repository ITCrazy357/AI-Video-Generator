# Trạng thái job

| Trạng thái | Khi nào |
| --- | --- |
| PENDING / WAITING_DEPENDENCY | Chờ xếp hàng hoặc đợi take nguồn |
| VALIDATING | Đã claim với lease |
| RUNNING | Đang tạo MP4 gốc |
| DOWNLOADING | Nhận đường dẫn kết quả; Mock có thể báo lỗi tải |
| VERIFYING | Giải mã và kiểm tra video gốc |
| PROCESSING | Chuẩn hóa, trim và sinh khung ảnh |
| COMPLETED | Take và usage đã ghi cùng transaction |
| FAILED | Lỗi xác định, có giai đoạn và lịch sử |
| UNKNOWN | Kết quả chưa rõ, cần đối soát |
| CANCEL_REQUESTED / CANCELLED | Chờ hủy hoặc đã kết thúc do hủy |

Batch có RUNNING, PAUSED, STOPPED hoặc ARCHIVED. PAUSED thuộc batch. Khi FAILED, thử lại từ download, verify hoặc process nếu có video gốc. Retry poll giữ cùng job. Render lại có chủ đích dùng job cũ với lượt PROCESS hoặc batch mới cho take mới. UNKNOWN chỉ có thể đóng sau xác nhận đối soát; không tự gửi lại. Phục hồi bản sao không chạy lại việc chưa hoàn thành.

Tiến độ giai đoạn render và process lấy từ số frame FFmpeg báo. Thời gian chờ, tải và xác minh hiển thị trạng thái. Không tính ETA khi thiếu dữ liệu.
