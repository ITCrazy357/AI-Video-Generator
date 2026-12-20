# Kiểm tra chất lượng

Mở từ **Sản xuất video**. Chọn bản storyboard, phạm vi và chế độ lấy mẫu. Có thể kiểm tra take hiện tại, nhóm shot, cảnh, batch, storyboard, media thay đổi, video đã nhập hoặc Rough Cut. Cột trái lọc theo mức độ, loại và nguồn. Trình xem có nút bước frame, mốc cảnh báo và so sánh. Inspector cho xem kỹ thuật, dấu hiệu hình ảnh, bằng chứng và duyệt.

Video Production → Quality Run → giải mã và lấy mẫu → kiểm tra metadata và tín hiệu hình ảnh → duyệt → Quality Approval Manifest. Hàng đợi SQLite có ưu tiên, tối đa hai tác vụ QC và chia giới hạn sáu tác vụ hoạt động với Phase 06. Pause ngăn nhận thêm, job đang chạy được hoàn tất. Cancel ngắt cả lượt hoặc job chọn. Lease 8 giây, heartbeat 1,25 giây. Khi restart và lease hết, tiếp tục phân tích cùng item. Cập nhật đẩy qua SSE của Phase 06, polling mỗi 4 giây.

Xuất Report JSON, Issue CSV, Summary HTML, ZIP chứa ảnh đã giữ, Quality Approval Manifest hoặc In và lưu PDF trên Chrome/Edge. PDF dùng văn bản tiếng Việt có thể sao chép. HTML dùng ảnh bằng chứng qua ứng dụng đang chạy; ZIP tải ảnh và JSON độc lập.
