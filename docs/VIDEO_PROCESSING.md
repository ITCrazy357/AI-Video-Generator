# Xử lý video

FFmpeg 7.1 chạy bất đồng bộ, giới hạn luồng encode/filter. Local render lấy ảnh theo thứ tự và hỗ trợ các hiệu ứng ảnh. Phối hợp ảnh đã nhập và lấy ảnh cuối từ take phụ thuộc. Kho chưa có ảnh dùng nền có nhãn. Bố cục Canvas được giữ là metadata. Adapter FFmpeg chưa raster hóa toàn bộ lớp Canvas.

Quy trình xử lý chuẩn dùng setpts cho tốc độ, fps để chuyển CFR, resize với pad hoặc crop, trim theo **start_frame/end_frame**, setpts về gốc và encode H.264 yuv420p. Bản chuẩn có AAC stereo 48 kHz, tạo track im lặng nếu nguồn không có tiếng. Khung đầu, cuối và thumbnail tách theo số frame giải mã. Có thể tạo proxy tối đa rộng 480 px. Từng tệp hoàn chỉnh ghi vào tên tạm và đổi tên sau kiểm tra. Bản gốc Import được giữ ở thư mục imports, bản tạo của FFmpeg hoặc Mock nằm trong takes.

Frame output được đối chiếu với planned và FPS của storyboard. Ví dụ 13 s ở 24 FPS dùng 168 + 144 frame từ bản gốc 192 + 144 frame.
