# Sản xuất video

Mở **Sản xuất video** từ Storyboard, chọn dự án và bản duyệt. Chọn chế độ, cấu hình mặc định hoặc cấu hình riêng cho cảnh và shot. Nút **Kiểm tra kế hoạch** hiển thị chi phí, dữ liệu thiếu và liên kết đến shot. Chọn một shot, một cảnh, toàn bộ, shot đã đánh dấu, shot thiếu hoặc shot lỗi để tạo batch.

Storyboard đã duyệt → Production Manifest 1.0 → kiểm tra snapshot và đồ thị → Generation Plan → batch SQLite → xử lý provider → video gốc → giải mã kiểm tra → chuẩn hóa và trim → take → duyệt → Rough Cut và Video Assembly Manifest.

Ba adapter hoạt động ngoại tuyến gồm Local FFmpeg, Mock và Manual Import. Có thể trộn cả ba trong một batch. Đổi cấu hình chỉ ảnh hưởng batch tiếp theo. Tạo lại dùng batch khác và thêm take. Xem [hàng đợi](GENERATION_QUEUE.md), [nhập clip](../user-guide/MANUAL_VIDEO_IMPORT.md) và [xuất bản dựng thô](VIDEO_ASSEMBLY_MANIFEST.md).

Giới hạn và dự toán đều dùng số liệu ứng dụng. Local, Mock và Import có phí API bằng 0. Phí tại công cụ bên ngoài không thuộc thống kê. Cloud chưa có adapter, giá chưa xác định. Trước khi tạo batch, backend đối chiếu giới hạn dự án, batch, shot và dung lượng đĩa.
