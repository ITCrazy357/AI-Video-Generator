# ETA của xưởng tự động

Mỗi lần chạy có đồng hồ xử lý riêng. Đồng hồ tạm ngừng khi cần người duyệt hoặc người dùng dừng. Pipeline lưu một dự đoán khi có dữ liệu lịch sử và đối chiếu sai số lúc hoàn thành.

- Mô hình đọc tối đa 40 lần hoàn thành gần đây trong kho, chọn các mẫu gần nhất có cùng provider. Khi dự đoán thời gian mã hóa, codec và cấu hình encoder phải khớp.
- Chỉ lấy thời gian xử lý đã được ghi theo đồng hồ hoạt động. Loại lịch sử cũ chỉ có mốc giờ bắt đầu và kết thúc vì có thể chứa thời gian chờ duyệt, tạm dừng hoặc chờ tạo lại. Video và hậu kỳ cần mẫu cùng nhánh đầu vào.
- Thời lượng, số shot, số pixel, FPS và số worker ảnh hưởng khối lượng dự kiến. Mô hình ưu tiên các lần chạy có cùng mốc nhập liệu, cấu hình âm thanh và phụ đề.
- ETA dùng trung vị tối đa bảy mẫu gần nhất. Cần từ hai mẫu để sử dụng kết quả lịch sử của một công đoạn. Tiến độ quan sát được có thể điều chỉnh phần thời gian còn lại của công đoạn đang chạy.
- Backend tính đường găng để kiểm tra phụ thuộc. ETA toàn pipeline cộng các công đoạn còn lại vì mỗi run chỉ có một bộ điều phối đang thực thi một stage. Hàng đợi clip và QC vẫn có thể xử lý nhiều shot song song.
- Khi thiếu dữ liệu hoặc đang đợi quyết định, bảng theo dõi hiển thị **Đang ước tính** hoặc trạng thái chờ. Số shot mỗi phút, FPS render và tỷ lệ so với thời lượng thực dùng tiến độ đã ghi nhận. Những giá trị đang chạy là ước lượng.

**Sai số ETA** trong lần hoàn thành là thời gian xử lý thực tế sau thời điểm dự báo trừ thời gian đã dự báo. Dữ liệu mẫu và tải trên máy có thể khác cấu hình sản xuất. Lần chạy thiếu mẫu hoạt động so sánh sẽ không có sai số lưu. Dùng `node tests/phase1111-eta.mjs` để kiểm tra bằng media thật và một mẫu cũ có timestamp kéo dài bất thường.
