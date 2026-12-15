# Giao diện xưởng tự động

Biểu mẫu giữ yêu cầu chưa gửi trong trang. Màn hình tiến độ lấy revision và trạng thái từ backend qua SSE, kèm polling khi mất kết nối. Chọn một công đoạn để xem phụ thuộc, lý do chờ, checkpoint và đường dẫn tới module đang xử lý. Thẻ shot cho xem take và yêu cầu tái tạo. Bản xuất phát ngay trong trang sau khi xác minh.

| Môi trường | Tính năng |
| --- | --- |
| Local | Ba chế độ, hệ thống hàng đợi đầy đủ, mã băm từng tệp, ZIP và mẫu cá nhân. |
| Demo đầy đủ | Pipeline Mock theo phiên độc lập, tối đa 30 giây, bốn lần sản xuất, một worker. Tệp trong phiên có thời hạn. |
| Demo rút gọn | Xem tiến độ mô phỏng dựa trên dữ liệu nháp trình duyệt, mở nhanh bước tương ứng. |
| Xưởng công khai chính thức | Giữ quyền AI của các module hiện có, pipeline Phase 11 chỉ mở ở Local và Demo. |
