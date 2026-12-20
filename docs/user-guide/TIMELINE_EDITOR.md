# Timeline Editor • Phase 08

Mở Timeline từ trang chủ, Sản xuất video hoặc Kiểm tra chất lượng. Chọn dự án rồi tạo bản dựng trống hoặc nạp từ storyboard đã duyệt. Bản dựng từ storyboard giữ thứ tự và số frame dự kiến, take chính và trạng thái QC. Nếu thiếu take, một clip giữ chỗ vẫn chiếm đúng khoảng. Giao diện có thư viện media, trình xem, thuộc tính clip, timeline và hàng đợi xuất.

| Thao tác | Cách dùng |
| --- | --- |
| Thêm media | Nhập video, âm thanh hoặc ảnh. Kéo thả media vào track phù hợp, hoặc dùng dấu cộng để chèn |
| Sắp xếp | Kéo clip, đặt frame bắt đầu trong thuộc tính hoặc chuyển track. Bật Bắt điểm để hút vào biên clip, marker và playhead |
| Trim | Kéo tay nắm hai đầu hoặc sửa số frame và In nguồn |
| Tách | Đưa playhead vào clip và chọn Tách. Phần sau tiếp tục từ đúng frame nguồn |
| Xóa thường hoặc xóa dồn | Xóa thường để lại khoảng trống. Xóa dồn kéo các clip sau trên cùng track |
| Chuyển cảnh | Chọn clip vào, nhập số frame hòa tan với clip trước. Clip vào chồng theo số frame này. Điều chỉnh fade đầu/cuối riêng |
| Lớp hình | Track video phía trên phủ track phía dưới. Ảnh tĩnh dùng chung track video. Có crop, pad và độ mờ |
| Âm thanh | Đặt âm lượng, fade hay tắt tiếng clip/track. Âm thanh trong video cũng có thể trộn |
| Phụ đề | Dán hoặc nhập SRT, tạo caption tại playhead, sửa nội dung rồi tải SRT hoặc burn-in khi xuất |
| Phím tắt | Space phát/dừng, mũi tên trái/phải bước frame, S tách, Delete xóa, Ctrl+Z/Ctrl+Shift+Z hoàn tác/làm lại, Ctrl+S lưu |
| Biên tập an toàn | Track khóa bảo vệ clip. Marker lưu cùng bản dựng. Tự lưu sau 650 ms. Tab cũ nhận 409 và có thể tải JSON nháp |

Timeline có thể đặt kích thước/FPS và đổi tên. Revisions là snapshot bất biến, khôi phục bản cũ tạo revision mới. Tắt hiển thị track loại hình và tiếng của track đó khỏi render; mute chỉ loại tiếng. Bản xem trước tương tác dùng HTML media. Bản xem trước đã render dùng cùng FFmpeg với bản xuất, độ phân giải giảm.

Xem [cơ chế render](../architecture/TIMELINE_RENDER.md) và [bàn giao](../architecture/TIMELINE_HANDOFF.md).



## Âm thanh và phụ đề Phase 09
Nút **Âm thanh & Phụ đề** mở bảng thoại/take, trộn âm, phụ đề và xuất thử trong cùng Timeline. Xem [hướng dẫn thao tác](AUDIO_WORKSPACE.md).

