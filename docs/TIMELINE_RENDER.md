# Render Timeline cục bộ

Khi xuất, client lưu revision rồi tạo render job có token và config. Backend gắn chính xác project, sequence, revision, kiểm tra nguồn và điều kiện duyệt. Lỗi hash hoặc tệp thiếu chặn render, trừ clip giữ chỗ đã xác nhận. Job chỉ đọc revision đã chốt. Retry dùng cùng revision. SSE và polling báo trạng thái. Progress đến từ frame FFmpeg encode.

Trong FFmpeg, video và ảnh được resample theo FPS timeline, trim theo frame, crop/pad về khung và offset theo start. Video track chồng theo thứ tự, với alpha fade cho dissolve. Âm thanh resample 48 kHz stereo, trim và delay theo sample, hiệu chỉnh gain/fade, trộn và giới hạn đỉnh. Phụ đề có thể burn-in qua libass. Đầu ra MP4 H.264/AAC, yuv420p. Bước cuối giải mã lại để đối chiếu kích thước, FPS, thời lượng và tổng frame.

Render dùng file filter graph và ASS tạm. Kết quả công bố bằng rename sau khi kiểm tra hoàn tất. Hủy ngắt FFmpeg. Queue có lease 8 giây và heartbeat 1,25 giây; restart chờ lease hết rồi tiếp tục job. Mỗi máy chủ có một render Timeline đồng thời và chia giới hạn xử lý với sản xuất/QC. Tệp .part của worker bị tắt đột ngột có thể còn, không đưa vào phiên bản.

Giới hạn hiện tại là 16 track, 500 clip, 120 tệp nguồn khác nhau mỗi render, hai giờ và tối đa 2.073.600 pixel. Timeline dùng FPS nguyên. Tệp tạm dựa trên revision/job; video và audio gốc giữ nguyên. Browser preview có thể khác vài frame ở đường cắt khi decoder đang tải. Dùng bản render để kiểm tra chính xác.



## Mix và FPS phân số
Các job WAV và MP4 dùng chung revision, token, tiến độ, hủy và lease. Thời gian được tính từ FPS phân số, cắt WAV theo mẫu tuyệt đối. Nhánh hình nối các đoạn liền kề cùng nguồn khi đủ điều kiện. Cấu trúc nhiều lớp, fade và hòa tan vẫn dùng overlay. WAV nhóm áp dụng track/clip và ducking trước master. WAV tổng và MP4 dùng limiter và tùy chọn loudnorm. Kiểm số frame và đo lại đầu ra sau giải mã.

