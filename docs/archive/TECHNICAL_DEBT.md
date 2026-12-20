# Phạm vi còn mở sau Phase 11.11

Đã rà lại đồ thị import tĩnh của 110 file JavaScript nghiệp vụ. Bộ quét không thấy vòng trong các import tĩnh được nhận diện. Import động và code chạy qua trình duyệt còn phụ thuộc kiểm thử runtime. Các module Timeline, Storyboard và adapter media dài nhất tiếp tục được theo dõi theo mức thay đổi và lỗi thực tế.

- ETA cần mẫu thực tế của provider và encoder. Dữ liệu hiện dùng Mock, bộ mã hóa cục bộ và thiết bị sẵn trên máy.
- Hỗ trợ Character Profile, Environment Profile, ảnh, media theo ID cùng kho. Đầu vào từ hệ thống khác phải nhập vào các module chuyên trách trước khi tái sử dụng. JSON shot và prompt dùng hợp đồng có giới hạn, thiếu liên kết bắt buộc sẽ hiển thị ở bước kiểm tra.
- Đo tải kéo dài hiện báo số liệu Node, SQLite, SSE và tiến trình FFmpeg. Số handle ở cấp hệ điều hành và tiến trình còn lại sau mất điện chưa được quan sát toàn diện trên mọi nền tảng.
- SQLite chia sẻ một kết nối ghi. PostgreSQL vẫn dùng khóa ghi tư vấn cho luồng tương thích, nên chưa đại diện cho tải phân tán nhiều máy. SSE dùng bộ nhớ từng tiến trình, mất sự kiện giữa hai tiến trình được bù bằng đọc lại trạng thái.
- Thao tác sao lưu tiếp tục dùng bản sao toàn kho để giữ nguyên run ID. Khôi phục một dự án độc lập bằng cơ chế cũ giữ dữ liệu biên tập và media trong phạm vi đã công bố.

Phase 12 có thể tập trung vào UX của điểm duyệt, trạng thái nhập liệu và chẩn đoán lỗi theo shot. Mọi thay đổi giao diện rộng cần giữ các hợp đồng dữ liệu đã kiểm thử.
