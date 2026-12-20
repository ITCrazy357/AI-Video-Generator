# Kiểm tra chất lượng

- **Biên kịch và storyboard** kiểm dữ liệu có cấu trúc, thời lượng, dữ liệu khóa, prompt và tham chiếu hợp lệ.
- **Clip** dùng bộ chuẩn hóa FFmpeg và QC để kiểm tra giải mã, FPS, số frame, kích thước và checksum. Các cảnh báo tín hiệu thị giác như tối, đóng băng và liên tục cần xem theo ngữ cảnh.
- **Audio** nếu Brief yêu cầu âm thanh, kiểm nguồn hợp lệ, mix và mẫu WAV ở 48 kHz. Bản MP4 xác minh luồng âm thanh, phụ đề kết xuất, thông số hình và đọc giải mã.
- **Quyết định duyệt** được giữ trong các module nghiệp vụ. Xác nhận xuất bản nháp chỉ cấp phép cho lần xuất. Dữ liệu Mock có nhãn riêng.

Chuẩn hóa an toàn dùng hàng đợi sản xuất hiện có. Khi bật autoRepair, lỗi kỹ thuật ở bước xử lý clip có thể thử lại bước chuẩn hóa từ nguồn đã lưu, trong giới hạn Brief. Lỗi checksum và cảnh báo thị giác cần xem ở module quản lý nguồn. Đổi take hoặc nhập lại tệp trước khi thử tiếp.
