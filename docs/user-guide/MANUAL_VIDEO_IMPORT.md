# Nhập video vào shot

Kéo tệp hoặc chọn nhiều video trong **Nhập video**. Ứng dụng nhận MP4, MOV, WebM, MKV và AVI nếu decoder đọc được. Mỗi tệp tối đa 512 MiB. Kiểm tra nội dung bằng giải mã. Tệp nguồn lưu riêng, có SHA-256, tên, kích thước, thời lượng, FPS, số frame, codec và thông tin âm thanh.

Đặt tên theo **Scene_001_Shot_001** hoặc UUID shot. Giao diện đề xuất và yêu cầu xác nhận ánh xạ trước khi tạo batch. Có thể chọn lại video đã nhập hoặc sao chép video thuộc kho dự án hiện tại.

Cấu hình Manual Import chọn video, trim đầu/cuối theo frame tại FPS đích, tốc độ 0,5–2, căn khung và tùy chọn giữ khung cuối. Nếu nhập trim cuối, tổng video sau đổi tốc độ trừ hai phần trim phải khớp số frame kế hoạch. Video thiếu frame bị chặn nếu chưa chọn chính sách xử lý. Đổi thời lượng kế hoạch thực hiện tại Storyboard và duyệt lại. Khi tạo lại, clip gốc và take cũ vẫn giữ.

Xuất Shot Package cho một hoặc nhiều shot. ZIP có prompt theo loại, thiết lập, metadata, README và ảnh tham chiếu vật lý. Với khung dùng layout, dữ liệu Canvas nằm trong metadata. Có thể xuất riêng PNG phác thảo trong Storyboard.
