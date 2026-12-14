# Lộ trình Khung Hình

Phase 01–03.1 đã hoàn thành trong phạm vi ngoại tuyến. Phase 04 chưa bắt đầu. Các mốc còn lại là đề xuất theo thứ tự phụ thuộc. Mỗi mốc giữ luồng tự soạn và bộ kiểm thử cục bộ.

| Phase | Phạm vi | Tiêu chí hoàn thành |
| --- | --- | --- |
| 01 | Xác minh nền tảng Windows | Chạy launcher, health, quản lý dự án, JSON, SRT và ghép ba clip đúng 12 giây |
| 02 | Độ bền dữ liệu dự án (đã hoàn thành) | SQLite, migration, CRUD, lịch sử, autosave có kiểm tra rev, job mock bền vững, kiểm tra thiếu media, phục hồi backup sang ID mới |
| 03 | Ý tưởng và kịch bản (đã kiểm thử mock) | Tách cấu hình nhà cung cấp, kiểm tra cấu trúc phản hồi và cho duyệt kịch bản trước khi chia cảnh. Kiểm thử ngoại tuyến cho phản hồi lỗi, rỗng và sai định dạng |
| 03.1 | Kết nối AI văn bản (đã thử HTTP giả) | Khóa phiên, kiểm tra quyền, bật Live thủ công, giới hạn chi phí, hủy, xử lý lỗi, bộ thử 7 bài. Chưa thử trả phí. |
| 04 | Phân tích kịch bản | Hồ sơ nhân vật, vật thể, môi trường, thời gian và phong cách có thể sửa. Hỗ trợ phim không có nhân vật và nhiều thể loại |
| 05 | Phân cảnh và storyboard | Sắp xếp cảnh, tạo prompt ảnh và chuyển động riêng, duyệt khung đầu/cuối cùng ảnh tham chiếu. Giữ liên kết khi đổi thứ tự |
| 06 | Tạo video từng cảnh | Kiểm chứng tác vụ với provider thực được duyệt, giới hạn chi phí, tránh gửi trùng, tiếp tục sau gián đoạn và giữ phiên bản cũ khi dựng lại. Tách kết quả mô phỏng khỏi lần thử thật được duyệt |
| 07 | Kiểm tra tính nhất quán | So sánh đặc điểm đã duyệt và ranh giới cảnh, nêu sai lệch cụ thể, cho phép bỏ qua hoặc dựng lại riêng cảnh bị ảnh hưởng |
| 08 | Dựng phim | Kiểm tra metadata, chuẩn hóa clip trước khi ghép nếu cần, xác minh thứ tự và thời lượng trên bộ clip khác định dạng |
| 09 | Âm thanh và phụ đề | Thu hoặc tổng hợp lời, trộn nhạc và tiếng nền, căn phụ đề theo timeline, kiểm thử cả phim im lặng và phim có thoại |
| 10 | Xuất bản hoàn chỉnh | Chọn cấu hình đầu ra, xem trước, xuất MP4 và phụ đề rời hoặc gắn vào phim, kiểm tra đồng bộ và phục hồi dự án trên máy khác |

Trước khi chạy dịch vụ có phí cần thống nhất nhà cung cấp, ngân sách và phạm vi thử. Đánh giá chất lượng bằng nhiều dự án độc lập, gồm cả cảnh không có người. Chỉ xem luồng tích hợp thực là đã đạt khi có kết quả thực tế tương ứng.
