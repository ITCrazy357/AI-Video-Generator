# Storyboard • Phase 05

Ở Local Phase 14, [bước Hình ảnh](USER_FLOWS.md) tiếp nhận đường dẫn cũ `storyboard.html`. Các hướng dẫn dưới đây dành cho giao diện nhiều công cụ trong Demo.

Mở Storyboard từ dự án, Xưởng biên kịch hoặc Thư viện. Chọn dự án có bản duyệt rồi chọn **Tạo bảng**. Nếu chưa có kịch bản, vào **Dự án mẫu** trong Thư viện.

Luồng bàn giao là Script → Scene → Shot → Asset → Prompt → Storyboard Approval → Production Manifest. Cảnh nằm trong phiên bản kịch bản. Mỗi shot giữ ID cảnh, thuộc tính tài sản, ảnh và lịch sử prompt riêng. Sửa bảng không ghi ngược vào kịch bản.

## Biên tập

- Cột trái dùng để tìm, lọc, thu gọn cảnh và sắp xếp. Chọn một thẻ để chỉnh ở cột phải. Trên điện thoại mở **Cảnh** hoặc **Thuộc tính** để hiện bảng dưới. Dùng mũi tên thay cho kéo thả.
- Lưới và danh sách phân trang 12 shot. Chế độ tập trung chỉ hiện shot chọn. Đánh dấu nhiều thẻ để đổi cỡ cảnh, chuyển động, ánh sáng, phong cách, frame, tài sản, ghi chú prompt hoặc trạng thái. Bỏ qua shot khóa.
- Thay đổi được gom trong 550 ms. Undo và Redo giữ tối đa 25 bước trong bộ nhớ. Nếu tab khác đã lưu, tải bản nháp JSON trước khi tải lại. Chưa hỗ trợ tự hợp nhất hay nhập lại bản nháp.
- **Lịch sử** cho phép đổi tên, xem các lần lưu, phục hồi shot đã xóa và mở bản cũ thành nhánh. **Duyệt** cho phép lưu trữ bằng ARCHIVED. Bảng lưu trữ còn trong danh sách để mở lại.

## Duyệt và sửa kịch bản

DRAFT và PLANNED là các điểm bắt đầu. Duyệt từng shot, chuyển IN_REVIEW, yêu cầu sửa REVISION_REQUESTED hoặc duyệt cả cảnh. APPROVED và READY_FOR_GENERATION yêu cầu mọi shot được duyệt. Hãy xử lý ERROR, BLOCKING và prompt cũ. INFO và WARNING cần người biên tập xem xét. Xác nhận có chủ đích chỉ áp dụng cho các khác biệt có nút xác nhận.

Khi đổi kịch bản ở tab khác, chọn **So sánh kịch bản → Đọc lại dữ liệu dự án**. OUTDATED là trạng thái tính khi đọc theo ID và nội dung cảnh. So sánh hai phía, duyệt kịch bản mới rồi lập lại cảnh thay đổi thành bảng khác. Cần xử lý shot khóa ở phần bị thay đổi. Phiên bản gốc vẫn truy xuất được.

Xem [chia shot](../architecture/SHOT_PLANNING.md), [máy quay](../architecture/CAMERA_SYSTEM.md), [prompt](../architecture/PROMPT_ENGINE.md), [xem trước](ANIMATIC_PREVIEW.md) và [xuất](STORYBOARD_EXPORT.md).

## Chuyển sang sản xuất

Chọn **Sản xuất video** khi xem storyboard đã duyệt. Trang mới nhận ID dự án, bảng và phiên bản. Kiểm tra lại các cảnh OUTDATED hoặc tài sản khóa nếu Generation Plan báo lỗi. Xem [Video Production](../architecture/VIDEO_GENERATION.md).
