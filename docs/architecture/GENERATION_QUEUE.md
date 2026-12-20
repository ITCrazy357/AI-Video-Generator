# Hàng đợi SQLite

generation_batches giữ snapshot gzip bất biến của manifest và cấu hình từng shot. generation_jobs có FK batch và mã shot, đồng thời giữ hợp đồng job dựng cũ. generation_attempts giữ lượt submit, poll, download, validate, process, recover và reuse. Batch token ràng buộc fingerprint để tránh đổi đầu vào khi gửi lại do mất kết nối.

Lập kế hoạch kiểm tra phụ thuộc thiếu hoặc vòng. Job chỉ nhận khi batch RUNNING, dự án ACTIVE và take nguồn đã hoàn thành hoặc đã ghim trong snapshot. Shot phụ thuộc dùng ảnh cuối của take nguồn. Nếu job cha lỗi, giữ WAITING_DEPENDENCY và hiển thị nguyên nhân. Có thể sửa cấu hình với bỏ phụ thuộc có chủ đích hoặc chọn đưa cả shot nguồn vào batch mới.

Claim dùng BEGIN IMMEDIATE, ưu tiên High > Normal > Low, sau đó thời điểm và thứ tự chèn. Giới hạn mặc định mỗi dự án là 2 Local/Import, 3 Mock, 3 tổng. Toàn scheduler giữ tối đa 6 job đang xử lý. Worker có lease 8 giây và heartbeat 1,25 giây. Khi gián đoạn, scheduler chờ lease hết hạn và tiếp tục cùng job ID. Ghi RECOVER và không thêm SUBMIT thứ hai. Tệp .part chưa công bố có thể còn nếu hệ điều hành tắt đột ngột; ứng dụng không đọc chúng làm take.

Tạm dừng ngăn claim mới. Dừng hủy job chưa nhận, để job đang chạy kết thúc. Hủy riêng có AbortController. SSE gửi tín hiệu thay đổi, client đọc snapshot mới và polling 4 giây kể cả khi mất kết nối.
