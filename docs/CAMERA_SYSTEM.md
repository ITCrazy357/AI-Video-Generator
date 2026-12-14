# Camera và bố cục

Mở Thuộc tính → Máy quay và bố cục. camera.mjs chứa tên thuật ngữ, diễn giải tiếng Việt và sơ đồ Canvas cho cỡ cảnh, góc, chuyển động, ống kính và bố cục. Tiêu cự nằm trong giá trị lens, ví dụ 35mm. Nhập thêm độ sâu trường ảnh, vị trí máy, vị trí chủ thể, điểm nét, hướng và phía trục.

Khi hai shot có lớp và giá trị phía trục trái dấu, hệ thống cảnh báo khả năng vượt trục 180°. Đây là dấu hiệu để xem lại. Thông số máy là chỉ dẫn và không đảm bảo model tương lai thực hiện chính xác.

## Thiết kế

Chọn **Bố cục**, đặt tỷ lệ cho bảng, chọn nền và thêm lớp từ tài sản. Kéo marker hoặc ảnh, chỉnh tỷ lệ, góc, thứ tự, hướng nhìn và chuyển động. Bật lưới và vùng an toàn để căn chữ. Tâm x, y nằm trong [0,1] theo kích thước khung. Khóa lớp để bảo vệ thông số. Lưu bố cục trước khi đóng hoặc xuất PNG phác thảo.

Trong **Khung ảnh**, đặt ảnh đầu, cuối, ảnh phụ hoặc chọn layout. Nối từ shot trước ghi ID nguồn và chữ ký khung cuối. Nếu dùng layout, thao tác này sao chép bố cục sang shot đích. Khi nguồn đổi hoặc đổi thứ tự, kiểm tra và nối lại thủ công. Ảnh tải lên trùng SHA-256 trong dự án dùng chung tệp.
