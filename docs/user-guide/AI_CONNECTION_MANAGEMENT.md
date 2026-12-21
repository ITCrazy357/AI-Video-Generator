# Kết nối AI trên máy cá nhân

Mở `Mo-ung-dung.cmd` và chọn [Cài đặt](http://127.0.0.1:4287/api-settings.html). Có thể bỏ qua toàn bộ bước này để nhập kịch bản, ảnh, clip và giọng đọc, dựng bằng FFmpeg hoặc tải tư liệu CapCut.

1. Chọn dự án và đặt trần USD cùng số yêu cầu tối đa đang chờ xử lý hoặc đối soát. Sổ giữ ngân sách nội bộ, không phản ánh số dư tài khoản.
2. Trong **OpenAI**, nhập khóa vào ô mật khẩu và bấm **Lưu khóa**. Windows mã hóa khóa ngay cho tài khoản hiện tại. Khi thấy **Đã lưu khóa trên Windows**, ô mật khẩu trống là bình thường. Lần mở sau, chọn **Mở khóa đã ghi nhớ**. Muốn dùng cả hình ảnh, đánh dấu **Cho phép dùng cùng khóa để tạo ảnh** trước khi lưu hoặc chọn **Lưu quyền dùng ảnh** sau đó.
3. Trong **Kling AI**, nhập một [API Key của Kling](https://kling.ai/dev/api-key) và chọn **Lưu khóa Kling**. Lần mở sau, chọn **Mở khóa Kling đã ghi nhớ**. Không nhập cặp Access Key và Secret Key cũ. Bạn có thể dùng ảnh tự nhập và bỏ qua OpenAI.
4. Chọn **Cho phép kiểm tra Cloud** rồi kiểm tra từng nhóm cần dùng. **Kiểm tra video** đọc thông tin tài khoản Kling. **Kiểm tra kịch bản** và **Kiểm tra hình ảnh** đọc thông tin model OpenAI. Các phép kiểm tra này chưa chứng minh tài khoản tạo được nội dung. Với video, xác minh quyền, hạn ngạch và giá như bên dưới. Chọn **Bật Live** riêng từng nhóm. Khởi động lại sẽ tắt quyền.
5. Từ bước sản xuất, kiểm tra nội dung, hình được phép gửi, số giây tạo, dự toán và giới hạn còn lại. Mỗi lần gửi cần xác nhận riêng. Xác nhận có hiệu lực tối đa 5 phút và mất hiệu lực nếu dữ liệu liên quan thay đổi. Bấm Hủy để thoát.

## Đơn giá video

Kiểm tra [bảng giá API](https://kling.ai/dev/pricing) cho **Kling 3.0, 720p, không tiếng** và gói của tài khoản. Nếu tính theo Unit, lấy số USD mỗi Unit của gói nhân với số Unit mỗi giây của đúng model. Nếu trừ tiền trực tiếp, dùng đơn giá USD mỗi giây của tài khoản. Nhập kết quả vào **Đơn giá Kling 3.0** và xác nhận khi bật Live. Không dùng số credit của ứng dụng web để điền vào ô USD.

Khi chưa biết giá, để trống để chỉ tra cứu tác vụ. Muốn đổi giá, bấm **Kiểm tra video** lần nữa rồi nhập giá và bật Live lại. Giá chỉ áp dụng trong phiên. Các giao dịch đã gửi giữ nguyên dự toán của từng lượt. [Chi tiết hợp đồng](../architecture/MEDIA_AI_INTEGRATION_PLAN.md).

## Bảo vệ thông tin xác thực

Dùng [khóa OpenAI](https://platform.openai.com/api-keys) dành cho dự án cá nhân, với quyền và hạn mức phù hợp. Chỉ nhập trên máy tin cậy. Không dán khóa vào chat, URL, JSON, tệp dự án hay bộ nhớ trình duyệt. Không chia sẻ ảnh chụp, HAR hoặc trace chứa thông tin xác thực. Đóng một tab chưa kết thúc phiên. Khi dùng xong, bỏ khóa khỏi phiên. Quên bản trên máy không thu hồi khóa tại nhà cung cấp.

Máy chủ nhận khóa qua X-Key trên loopback khi lưu. Bản mã DPAPI nằm dưới %LOCALAPPDATA%/KhungHinh/Accounts/, tách theo thư mục dự án, ngoài Git và gói sao lưu dự án. Phiên chỉ giữ tham chiếu. Ứng dụng không lưu khóa trong bộ nhớ đệm trình duyệt. Nếu trình duyệt đề nghị lưu mật khẩu, hãy từ chối để tránh có thêm bản sao. Tài khoản Windows là ranh giới bảo vệ. Không dùng chung tài khoản này nếu cần giữ riêng khóa.

**Bỏ khỏi phiên** giữ bản lưu. **Quên trên máy** xóa bản mã khi bạn xác nhận. Lưu lại đúng khóa đang dùng giữ trạng thái Live đã cấp. Đổi khóa hoặc kiểm tra lại sẽ yêu cầu bật Live lại. Nếu Windows không lưu được, ứng dụng báo lỗi và không chuyển sang giữ khóa mới trong phiên. Các kết nối từ phiên bản cũ chỉ còn trong lịch sử và không thể kích hoạt lại. Xem [nguyên tắc kiểm soát](../architecture/AI_ACCESS_CONTROL.md) và [kiểm thử](../development/PHASE13_4_TESTING.md).

## Khi bị gián đoạn

- Nếu thấy **Chưa kiểm tra**, hãy kiểm tra model trước. Thông báo này không có nghĩa là hết hạn mức. Nếu Windows báo lỗi, kiểm tra đúng tài khoản Windows và thư mục dự án trước khi thay khóa.
- Thiếu quyền, 401, 403 hoặc 429 cần kiểm tra tài khoản, quyền model, hạn ngạch hoặc tần suất. Không có cơ chế chuyển model hay tự gửi lại.
- Với Kling đang chờ, chọn **Kiểm tra tác vụ Kling** ở clip tương ứng để lấy kết quả, kể cả khi lần tải trước bị lỗi. Dùng đúng tài khoản đã gửi. Thao tác này không tạo clip mới.
- Với tác vụ Veo cũ, tra cứu mã trong lịch sử phí, lấy clip bên Google Cloud rồi dùng **Nhập clip**. Chỉ đối soát khi đã có chứng từ. Khung Hình không gọi Google hoặc chuyển tác vụ cũ sang Kling.
- Khi chưa rõ việc gửi hoặc phí thực, kiểm tra lịch sử theo dự án. Chọn đối soát, nhập mã dòng chứng từ và số tiền đã xác minh. Chỉ chọn 0 khi có chứng từ xác nhận không bị tính phí. Không dùng mã API làm bằng chứng. Lịch sử cũ giữ tên nhà cung cấp tại thời điểm phát sinh.
- Khóa đã ghi nhớ của dịch vụ cũ được giữ nguyên trên ổ đĩa. Luồng mới không mở lại hoặc sử dụng chúng. Demo dùng Mock. [Portfolio](PORTFOLIO_GUIDE.md) chỉ dùng OpenAI do chủ ứng dụng tài trợ cho kịch bản và ảnh. Khách không được lưu khóa.
