# Thành phần giao diện

| Thành phần | Cách dùng |
| --- | --- |
| Hành động chính, phụ và icon | `.kh-btn`, `.kh-primary`, `.kh-icon`. Đặt tên truy cập cho icon |
| Trạng thái | `.kh-chip` và nhãn văn bản, dùng `role="status"` cho thông báo động |
| Trạng thái trống | `.kh-empty` nêu nguyên nhân hoặc hành động tiếp theo |
| Điều hướng | Link thực với `aria-current`, ô tìm màn hình, điều hướng đầy đủ bằng bàn phím |
| Modal và drawer | `dialog`, tên truy cập, nút đóng và trả focus cho điều khiển mở |
| Nút gạt và chọn chế độ | Nút `aria-pressed`, nhóm radio, checkbox và select gốc |
| Thu gọn | Dùng `details/summary` cho menu dự án, công đoạn, nhật ký và thuộc tính |
| Media | Video và audio HTML, poster chung với mẫu công khai, ảnh tham chiếu tải lười |
| Tìm model | Input và datalist của Quản lý API. Giá trị khóa nhập dạng password |
| Upload | Input tệp có nhãn. Timeline hỗ trợ kéo thả bằng cơ chế sẵn có |

Các module nghiệp vụ giữ bảng, biểu mẫu, toast, kiểm tra lỗi và xác nhận hiện có. Chỉ nâng lên thành phần dùng chung khi có luồng sử dụng thực tế.
