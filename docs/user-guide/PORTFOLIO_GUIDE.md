# Hướng dẫn portfolio

Trang chủ mở thẳng **Dự án gần đây**. Bấm **Tiếp tục** trên **Tu tiên** để bắt đầu ở bước Clip với một ảnh có sẵn. Năm thẻ **Video mới** là năm bản nháp độc lập. Dùng **Ctrl+K → Giới thiệu và Demo** để trở lại [trang chọn xưởng](https://khung-hinh-portfolio.onrender.com/showcase).

[Mở xưởng chỉnh sửa](https://khung-hinh-portfolio.onrender.com/portfolio) rồi chọn **Tạo video**. Làm theo [bốn bước](USER_FLOWS.md) với kịch bản tự soạn, ảnh, clip và giọng đọc của bạn. Nếu chỉ có ảnh, duyệt ảnh rồi chọn **Dựng ảnh tĩnh bằng FFmpeg**. Bạn có thể tải riêng lời đọc, gói CapCut hoặc MP4. Bản dùng thử hỗ trợ tối đa 60 giây, 30 clip, 12 tệp giọng đọc, 4 lần dựng và 12 MiB mỗi tệp tải lên. Kho tạm 96 MiB. Hãy tải kết quả trước khi rời xưởng. Bản sao trong phiên cũng mất khi máy chủ khởi động lại hoặc phiên hết hạn sau 15 phút không hoạt động.

Mở **Cài đặt → Cập nhật hạn mức**. Tất cả khách dùng chung 2 USD trong cả đợt. Một phiên có thể dùng hết số dư. Khi còn hạn mức, nhập ý tưởng ở bước Kịch bản, xem và xác nhận dự toán 0,10 USD. Sau khi duyệt kịch bản, chọn cảnh ở bước Hình ảnh và xác nhận 0,20 USD mỗi ảnh, cộng 0,05 USD cho từng ảnh tham chiếu. Xem kỹ nội dung gửi sang OpenAI. Khoản đã giữ không tự hoàn lại.

Khi lập dự toán và trong lúc chờ OpenAI, nút thao tác và dòng trạng thái hiển thị công việc đang chạy. Bạn có thể hủy ở hộp xác nhận trước khi gửi.

Khi duyệt kịch bản có cảnh trống, xưởng đánh dấu cảnh đó và đưa con trỏ tới ô **Lời đọc**. Nhập lời đọc, mô tả hình ảnh hoặc chọn **Bỏ cảnh**, sau đó duyệt lại.

Khách không nhập khóa và không dùng Kling. Khi hết hạn mức hoặc máy chủ tạm dừng OpenAI, tiếp tục bằng kịch bản và ảnh tự nhập.

**Mở bản Demo** để thử dự án mẫu, tạo ý tưởng Mock, chỉnh prompt, đưa shot vào hàng đợi Mock, rồi mở Timeline để sửa phụ đề.

Trong Demo, chọn **Hướng dẫn tạo video**. Mỗi bước làm nổi bật khu vực được giải thích. Dùng **Tiếp theo**, **Quay lại** hoặc **Esc** để đóng. Bản đầy đủ đưa bạn qua các màn hình của dự án đang chọn. Bản xem nhanh dùng một ví dụ tạm để minh họa cách gắn clip mẫu và tải JSON hoặc SRT. Trong khi xem hướng dẫn, ứng dụng chỉ đổi màn hình và cuộn tới khu vực cần xem.

Các ví dụ có thể giải thích khi phỏng vấn gồm revision chống ghi đè, idempotency bằng token, worker lease qua restart, sao lưu có checksum, thiết kế media bất biến và Demo không có quyền kết nối DB cá nhân. Trang công khai chỉ hiển thị liên kết GitHub nếu `PORTFOLIO_REPOSITORY_URL` hợp lệ. Repository private có thể cần cấp quyền riêng để nhà tuyển dụng xem source.
