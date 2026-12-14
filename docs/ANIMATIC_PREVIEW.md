# Animatic cục bộ

Dùng Xem trước hoặc nút phát ở timeline. Kéo thanh thời gian để tua, nhảy shot, dừng, thay tốc độ, lặp và bật tắt thông tin. Chế độ toàn màn hình phụ thuộc trình duyệt. Đồng hồ lấy thời gian phát nhân FPS để tra shot đang hiển thị.

board-media.js vẽ khung đầu, bố cục, ảnh tham chiếu hoặc hình thay thế có nhãn. Hiển thị tên cảnh, shot, lời thoại và lời dẫn dạng phụ đề. Ảnh tĩnh giữ trong thời lượng shot. Khung cuối dùng cho đối chiếu và liên kết. Chưa có nội suy chuyển động, lồng tiếng hay track âm thanh.

Xuất MP4 gửi lần lượt một JPEG mỗi shot đến máy chủ loopback. backend/animatic.mjs cấp token, đối chiếu thứ tự, lặp theo số frame, chạy FFmpeg H.264 yuv420p rồi giải mã lại để đối chiếu FPS, độ phân giải, số frame và thời lượng. Cạnh dài 960 px, giới hạn 216.000 frame, tối đa 4 phiên đồng thời. Nếu lỗi hãy kiểm tra FFmpeg và giảm kích thước kế hoạch.
