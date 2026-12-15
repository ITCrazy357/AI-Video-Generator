# Render Timeline cục bộ

Khi xuất, client lưu revision rồi tạo render job có token và config. Backend gắn chính xác project, sequence, revision, kiểm tra nguồn và điều kiện duyệt. Lỗi hash hoặc tệp thiếu chặn render, trừ clip giữ chỗ đã xác nhận. Job chỉ đọc revision đã chốt. Retry dùng cùng revision. SSE và polling báo trạng thái. Progress đến từ frame FFmpeg encode.

Trong FFmpeg, video và ảnh được resample theo FPS timeline, trim theo frame, crop/pad về khung và offset theo start. Video track chồng theo thứ tự, với alpha fade cho dissolve. Âm thanh resample 48 kHz stereo, trim và delay theo sample, hiệu chỉnh gain/fade, trộn và giới hạn đỉnh. Phụ đề có thể burn-in qua libass. Đầu ra mặc định là MP4 H.264/AAC, yuv420p. Bước cuối giải mã lại để đối chiếu kích thước, FPS, thời lượng và tổng frame.

Render dùng file filter graph và ASS tạm. Kết quả công bố bằng rename sau khi kiểm tra hoàn tất. Hủy ngắt FFmpeg. Queue có lease 8 giây và heartbeat 1,25 giây; restart chờ lease hết rồi tiếp tục job. Mỗi máy chủ có một render Timeline đồng thời và chia giới hạn xử lý với sản xuất/QC. Tệp .part của worker bị tắt đột ngột có thể còn, không đưa vào phiên bản.

Timeline hỗ trợ 16 track, 500 clip, 120 tệp nguồn khác nhau mỗi render, hai giờ và tối đa 2.073.600 pixel trên khung dựng. Có thể xuất ở độ phân giải khác. Timeline hỗ trợ FPS nguyên và FPS phân số. Tệp tạm dựa trên revision/job; video và audio gốc giữ nguyên. Browser preview có thể khác vài frame ở đường cắt khi decoder đang tải. Dùng bản render để kiểm tra chính xác.



## Mix và FPS phân số
Các job WAV và MP4 dùng chung revision, token, tiến độ, hủy và lease. Thời gian được tính từ FPS phân số, cắt WAV theo mẫu tuyệt đối. Nhánh hình nối các đoạn liền kề cùng nguồn khi đủ điều kiện. Cấu trúc nhiều lớp, fade và hòa tan vẫn dùng overlay. WAV nhóm áp dụng track/clip và ducking trước master. WAV tổng và MP4 dùng limiter và tùy chọn loudnorm. Kiểm số frame và đo lại đầu ra sau giải mã.


## Phase 10 · Xuất bản trên máy cá nhân

1. Mở **Timeline → Xuất MP4**. Giữ **Theo Timeline** để xuất như trước hoặc chọn một cấu hình bên dưới. **Bản xem trước nhẹ** tạm bỏ qua cấu hình nâng cao.
2. Kiểm tra kích thước, số frame, thời lượng và phụ đề. Khi đổi tỷ lệ, **Giữ trọn** thêm viền đen. **Cắt giữa** có thể loại bỏ chi tiết ở mép. Phụ đề được ghi sau bước đổi khung. Nếu nguồn thiếu hoặc take chưa duyệt, xem lại QC hoặc xác nhận xuất nháp.
3. Bấm **Đưa vào hàng đợi**. Khi hoàn tất, xem hoặc tải MP4. Nút **Thông số JSON** tải cấu hình, phiên bản, trạng thái nháp, encoder thực tế, số byte và SHA-256. Trên Windows có thể dùng `Get-FileHash .\video.mp4 -Algorithm SHA256` để đối chiếu tệp đã tải.

| Cấu hình ban đầu | Kích thước | FPS | Bitrate hình mục tiêu |
| --- | --- | --- | --- |
| YouTube | 1920 × 1080 | 30 | 10 Mbps |
| TikTok và Facebook Reels | 1080 × 1920 | 30 | 8 Mbps |
| Bài đăng vuông | 1080 × 1080 | 30 | 6 Mbps |

Các giá trị trên là lựa chọn khởi đầu của ứng dụng. Mặc định dùng H.264, AAC stereo 48 kHz 192 kbps, CPU và giữ trọn hình. Tùy chỉnh cạnh ngắn 720, 1080, 1440 hoặc 2160 pixel. Trong giao diện, 2K chỉ QHD 2560 × 1440 khi xuất ngang. 4K ngang là UHD 3840 × 2160. Với khung vuông, hai cạnh bằng nhau. Phóng lớn nguồn độ phân giải thấp có thể làm hình mềm.

- **FPS** giữ nguồn hoặc đổi sang 24, 25, 30, 50, 60, 24000/1001, 30000/1001 hoặc 60000/1001. FFmpeg lặp hoặc bỏ frame theo mốc thời gian. Tổng số frame làm tròn gần nhất, tối thiểu một frame. Âm thanh giữ số mẫu của Timeline. Hai luồng có thể kết thúc lệch dưới một frame hình.
- **Chất lượng** cho chỉnh CRF 14–32 trên CPU, giá trị nhỏ giữ nhiều chi tiết hơn. **Bitrate mục tiêu** nhận 1–100 Mbps. Dung lượng ước tính gồm hình và tiếng, có thể khác tệp thật.
- **Ưu tiên GPU** khả dụng với bitrate. FFmpeg thử mã hóa một frame theo cấu hình đích bằng NVENC, QSV, AMF rồi VideoToolbox. Nếu không có thiết bị phù hợp, hàng đợi báo đã chuyển về CPU. Lỗi trong lúc xuất sau khi thử thành công sẽ dừng job. Có thể chọn lại CPU và tạo job mới. H.265 cần encoder HEVC, thường là libx265 trên CPU. Nếu trình duyệt không phát được, tải tệp về hoặc chọn H.264.
- **Kiểm tra** gồm đối chiếu nguồn, QC, giải mã đếm frame, kích thước, FPS, thời lượng, codec video và AAC 48 kHz trước khi công bố MP4. Giới hạn mã hóa nâng cao là hai giờ xử lý, bước kiểm tra tệp có giới hạn riêng. Nên thử một đoạn ngắn trước khi xuất phim dài ở 4K.
- **Portfolio** giữ mức tối đa 60 giây, 1.440 frame, 720p cho xưởng có worker. Bản Demo rút gọn dùng media có sẵn. Cấu hình xuất nâng cao dành riêng cho Local.
