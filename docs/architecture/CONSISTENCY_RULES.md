# Quy tắc liên tục

- Khóa thuộc tính hồ sơ tại từng trường. Phải lưu thao tác mở khóa trước khi sửa giá trị. Backend từ chối thay đổi trường đang khóa, kể cả khi client gửi cả yêu cầu mở khóa và sửa trong cùng lần lưu. Gỡ ghi đè xung đột trước khi khóa.
- Ưu tiên giá trị khóa hiện tại, sau đó ghi đè cảnh, sau đó bộ thuộc tính ghim hoặc bản mới nhất. Ghim không đóng băng toàn bộ thư viện. Chọn riêng ảnh cho cảnh. Với biến thể, bố cục trống lấy từ gốc.
- Khóa liên kết trang phục bảo vệ ID đã chọn. Các chi tiết bên trong trang phục có khóa riêng. Áp dụng tương tự cho các hồ sơ liên quan. Khóa metadata không kiểm soát nội dung văn bản prompt sửa tay.
- Kiểm tra theo bản duyệt. Đối chiếu nhân vật và bí danh, địa điểm cần có bối cảnh, hồ sơ lưu trữ, bản ghim cũ, ảnh thiếu, hash sai, trang phục và thay đổi trạng thái đạo cụ. Không tự thêm người vào cảnh không có vai.
- Đây là kiểm tra dữ liệu cục bộ. Phân tích độ giống hình ảnh bằng Vision AI chưa có. Thiết kế tiêu chí ở Phase 07 và kiểm chứng bằng model thật tại Phase 13.
