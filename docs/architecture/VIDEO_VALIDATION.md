# Kiểm tra kỹ thuật video

FFmpeg giải mã luồng video và audio thật với xerror. Đếm frame từ progress, đọc thông tin luồng và container. Kiểm tra tệp có nội dung, SHA-256, codec, kích thước, FPS, pixel format, thời lượng và âm thanh. Khi FPS khai báo lệch so với số frame hoặc nhịp stream, báo nguồn có khả năng VFR. Normalize làm phẳng timestamp về FPS kế hoạch; không dùng stream copy khi trim.

blackdetect và freezedetect báo đoạn gần đen hoặc ít thay đổi. Ảnh tĩnh, fade và màn đen có thể là chủ ý. Chẩn đoán này hỗ trợ rà soát kỹ thuật, chưa đánh giá nội dung hình ảnh. Kiểm tra lại frame/FPS/kích thước/thời lượng sau xử lý và ghép. Máy thử dùng FFmpeg làm công cụ thăm dò tương đương vì chưa có FFprobe trên PATH.
