# Thư viện tài sản

Ở Local Phase 14, mở [bước Hình ảnh](USER_FLOWS.md). Các hướng dẫn dưới đây dành cho giao diện nhiều công cụ trong Demo.

Từ trang dựng chọn Tài sản, hoặc từ Xưởng biên kịch chọn Thư viện tài sản. Đường dẫn cũ là `library.html`. Chuyển dự án bằng danh sách trên cùng. Chọn Dự án mẫu để tự tạo một trong năm ví dụ độc lập. Không có dữ liệu mẫu được thêm tự động vào kho chính.

## Từ kịch bản đến hồ sơ

1. Duyệt kịch bản trong Xưởng. Trong Tổng quan chọn số bản duyệt rồi Phân tích. Chương trình đọc characters, locations và các cảnh, giữ số rev cùng ID cảnh. Không dùng số thứ tự để nối cảnh giữa bản cũ và mới.
2. Kiểm tra đề xuất, sửa hoặc loại bỏ trước khi chấp nhận. MOCK dùng từ khóa ngắn trong hành động, mô tả và ghi chú, có thể bỏ sót hoặc gợi ý sai. Danh sách đề xuất chỉ nằm trong bộ nhớ tab. Đổi bản hoặc tải lại bỏ phần chưa nhận.
3. Tên được chuẩn hóa Unicode, khoảng trắng và chữ thường để dò trùng trong từng loại. Gộp bổ sung cảnh chưa có vào hồ sơ đích, giữ các giá trị đích và có thể thêm bí danh nhân vật. Tách chia đôi danh sách cảnh theo thứ tự. Chỉnh lại tên, gỡ cảnh hoặc gán lại trước khi dùng.
4. Tạo thủ công không cần bản duyệt. Lần đầu bấm Tạo hồ sơ. Hồ sơ có sẵn tự lưu sau khoảng 650 ms. Chờ Đã lưu. Khi phiên khác đã thay đổi, giữ lại nội dung đang sửa trước khi bỏ nháp và tải lại. Không tự hợp nhất. Mục Lịch sử khôi phục thành phiên bản mới, không xóa lịch sử.
5. Trong Liên kết phân cảnh chọn bản, cảnh và Gán. Thiết lập cảnh cho phép ghim bộ thuộc tính cũ, chọn ảnh hoặc ghi đè. Từ Xưởng dùng Tài sản cảnh trên bản duyệt. Xem chiều ngược trong Xuất hiện trên từng hồ sơ.

## Ảnh và tái sử dụng

Kéo thả hoặc chọn ảnh trong hồ sơ đã lưu. PNG, JPEG, WEBP tĩnh, tối đa 8 MiB, mỗi cạnh tối đa 8192 px và tối đa 16.777.216 pixel. Backend kiểm tra tên, chữ ký, giải mã cục bộ bằng FFmpeg. Lưu nguyên file gồm cả metadata EXIF nếu có. Không gửi ảnh qua mạng ngoài. Ảnh đầu là đại diện. Bấm để phóng to, thay nhãn góc, đổi tên, di chuyển hoặc thay tệp. Thay ảnh không xóa bản cũ.

Dùng lại sao chép thuộc tính, khóa và ảnh vật lý giữa hai dự án. Các ID liên kết nội bộ, cảnh và lịch sử không mang sang. Xuất và Nhập JSON dùng cho metadata một hồ sơ, không mang tệp và quan hệ sang dự án mới. Nhân bản cả dự án hoặc sao lưu đầy đủ để giữ lịch sử và liên kết. Không dùng JSON trang dựng để thay cho backup.

## Giới hạn

Mỗi lần lưu tạo một dòng chứa một hồ sơ, không nhân bản cả thư viện. Đọc thư viện hiện tải cả lịch sử và đối chiếu hash ảnh đồng bộ. Thư viện rất lớn có thể chậm. Ghi filesystem và transaction SQLite không nguyên tử cùng nhau, lỗi giữa chừng có thể để lại file chưa được liên kết. Chỉ dùng trên máy cục bộ tin cậy.
