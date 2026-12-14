
# Quản lý khóa • Phase 03.1

- Người dùng nhập trực tiếp trong input password tại Cấu hình. Ô này không gắn vào state autosave, không thuộc CreativeBrief và không xuất cùng dự án. Trình duyệt xóa giá trị khỏi ô khi gửi. Không đồng ý lưu khóa vào trình quản lý mật khẩu nếu muốn chỉ giữ trong phiên.
- Khóa đi trong header X-Key của POST /studio op=connect đến 127.0.0.1, không nằm trong URL hay JSON. Backend chỉ đặt Bearer trên các endpoint cố định của nhà cung cấp đã chọn, từ chối chuyển hướng. Không lấy khóa từ biến môi trường. Không nhập khóa vào trường model hoặc nội dung kịch bản.
- backend/text/session.mjs giữ khóa đã xác thực trong Map của tiến trình theo ID dự án và cookie phiên kh31 ngẫu nhiên, HttpOnly và SameSite=Strict. Cookie không chứa khóa. Phản hồi chỉ chứa trạng thái, giá và hạn mức chọn lọc. Các tab cùng hồ sơ có thể chia sẻ kết nối dự án. Không cung cấp chức năng xem lại khóa.
- Ngắt kết nối, Dùng Mock, thay kết nối hoặc khởi động lại máy chủ bỏ tham chiếu tới khóa. Đóng tab có thể vẫn để khóa trong RAM backend tới khi ngắt hoặc dừng máy chủ. Không bảo đảm ghi đè vật lý vùng RAM do runtime quản lý. Không có lưu khóa lâu dài.
- Máy chủ chỉ chạy trên loopback. Đây là ứng dụng cá nhân trên máy tin cậy, không phải dịch vụ nhiều người dùng. Không chia sẻ phiên, proxy, HAR, ảnh chứa khóa, trace hoặc DevTools Network. Nếu nghi ngờ lộ khóa, thu hồi tại nhà cung cấp.
- Lỗi không chuyển tiếp nội dung thô từ provider. Kiểm thử dùng khóa giả sinh trong RAM và kiểm tra SQLite, thư mục tạm, backup, dữ liệu trả về, bộ nhớ web và log không chứa giá trị thử. Không tìm hoặc đọc khóa thật trên máy.
- Không có cơ chế tự đổi model, chuyển sang mock sau lỗi hay gửi lại generation thật. Hủy là ngừng chờ và ngắt kết nối HTTP từ backend. Provider có thể đã xử lý và tính phí.
