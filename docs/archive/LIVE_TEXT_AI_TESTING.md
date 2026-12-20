# Kiểm thử Text AI bằng tài khoản của bạn

Dùng dự án thử nghiệm độc lập và nội dung mẫu trong **Quản lý API → Kiểm thử AI văn bản**. Mở `Mo-ung-dung.cmd` rồi [cho phép kết nối Cloud](../user-guide/AI_CONNECTION_MANAGEMENT.md) trên loopback. Sau khi kiểm tra kết nối, người dùng tự chọn **Bật Live cho phiên này**. Mỗi lần chạy lại mở dự toán và yêu cầu xác nhận riêng.

Chạy TEST 01 bằng **Kiểm tra kết nối** trong cấu hình. Thử TEST 02 bằng ba ý tưởng hài tiếng Việt với dữ liệu mẫu, rồi kiểm schema, nội dung, thời gian, token và sổ chi phí. Các bài còn lại gồm kịch bản hoạt hình, nhân vật, bối cảnh, shot, visual/motion prompt, sửa cảnh, cảnh khóa, continuity, quảng cáo, giáo dục và dàn ý 5 phút. Bài sửa cảnh dùng kịch bản dự án thử đã lưu. Chọn cảnh đã khóa cho TEST 09, yêu cầu phải dừng trước khi gửi.

Nếu báo thiếu khóa hoặc vượt quota, kiểm tra quyền và hạn mức trong trang provider. Nếu báo thiếu giá, chọn model đã có giá và kiểm tra lại kết nối. Nếu báo rate limit, đợi trước khi cân nhắc chạy từng thao tác mới. Với timeout hoặc mất kết nối, mở lịch sử và đối soát trước. Khóa chỉ nhập trong app Local, trong ô mật khẩu. [OpenRouter](../user-guide/AI_CONNECTION_MANAGEMENT.md) · [OpenAI](../user-guide/AI_CONNECTION_MANAGEMENT.md)
