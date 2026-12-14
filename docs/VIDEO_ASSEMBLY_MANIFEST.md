# Video Assembly Manifest 1.0

**Xuất báo cáo** tải JSON để bàn giao cho Timeline Editor sau này. JSON giữ ID dự án/storyboard, version, thứ tự cảnh và shot, take chính, đường dẫn tương đối, trim, frame, FPS, kích thước, thời lượng, audio, ghi chú chuyển cảnh, duyệt, thiếu tệp và yêu cầu xử lý. Tham chiếu tệp có ý nghĩa trong kho đi kèm.

**Xuất Rough Cut** ghép shot được chọn theo thứ tự bảng. Khi chưa chọn riêng thì xuất toàn bộ. Thiếu media làm dừng xuất trừ khi bật placeholder. Nếu chọn placeholder, ứng dụng tạo clip có nhãn và giữ đúng số frame. Take phụ thuộc OUTDATED cần xử lý trước.

FFmpeg đưa clip lệch kích thước về kích thước take đầu, ghép luồng hình đã chuẩn hóa và encode lại audio để khớp tổng. Xác nhận số frame bằng giải mã sau ghép. Bản rough có thể chứa take chưa duyệt phục vụ biên tập. Báo cáo giữ trạng thái để nhận biết. Chuyển cảnh hậu kỳ và mix track thuộc phase sau.

## Phase 08

Người dùng có thể tạo Timeline từ dữ liệu manifest nội bộ. Video đã trim được đặt theo số frame usable. Xem [Timeline Handoff](TIMELINE_HANDOFF.md).
