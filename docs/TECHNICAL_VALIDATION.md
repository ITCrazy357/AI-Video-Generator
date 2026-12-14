# Kiểm tra kỹ thuật

Dùng FFmpeg để giải mã cả video và audio, kiểm tra SHA-256 và đếm frame. Nếu có ffprobe.exe cạnh app hoặc trên PATH thì lấy cấu trúc JSON stream/container, vẫn đối chiếu frame giải mã. KH_FFPROBE cho phép trỏ tới chương trình FFprobe có sẵn. Fallback trích thông số từ thông tin stream FFmpeg và trả null cho trường thiếu. Chỉ số FPS ở fallback là thông số FFmpeg báo, không suy diễn average FPS và audio duration khi không có dữ liệu. Hỗ trợ MP4, MOV, WebM, MKV và AVI như Phase 06.

So sánh kích thước, tỷ lệ hiển thị, FPS, số frame, thời lượng và audio với shot/preset. Timestamp mẫu bất thường tạo cảnh báo VFR hoặc thứ tự timestamp. Kiểm tra VFR ở Quick và Standard có thể bỏ sót biến động ngắn. Không bắt audio nếu preset cho phép silent. File thiếu, file hỏng và hash sai luôn chặn duyệt trên cùng nguồn.

Repair đi qua Phase 06. Tạo take mới theo trim, tốc độ, crop/pad, chiều cao, độ sáng, tương phản, bão hòa. FPS của bản sửa lấy theo storyboard. Bạn xem bản trước và sau rồi chọn take chính. Mỗi lần tạo giữ phiên bản gốc và có thể chọn lại.
