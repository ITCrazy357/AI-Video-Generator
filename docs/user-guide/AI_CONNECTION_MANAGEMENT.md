# Kết nối AI trên máy cá nhân

Mở `Mo-ung-dung.cmd` và chọn [Cài đặt](http://127.0.0.1:4286/api-settings.html). Có thể bỏ qua toàn bộ bước này để nhập kịch bản, ảnh, clip và giọng đọc, dựng bằng FFmpeg hoặc tải tư liệu CapCut.

1. Chọn dự án và đặt trần USD cùng số yêu cầu tối đa đang chờ xử lý hoặc đối soát. Sổ giữ ngân sách nội bộ, không phản ánh số dư tài khoản.
2. Trong **OpenAI**, nhập khóa vào ô mật khẩu và bấm **Lưu khóa**. Windows mã hóa khóa ngay cho tài khoản hiện tại. Khi thấy **Đã lưu khóa trên Windows**, ô mật khẩu trống là bình thường. Lần mở sau, chọn **Mở khóa đã ghi nhớ**. Muốn dùng cả hình ảnh, đánh dấu **Cho phép dùng cùng khóa để tạo ảnh** trước khi lưu hoặc chọn **Lưu quyền dùng ảnh** sau đó.
3. **Google Veo** dùng [Application Default Credentials](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/print-access-token) qua gcloud trên máy chủ. Đặt KH_GOOGLE_PROJECT từ môi trường khởi động, xác thực bằng `gcloud auth application-default login` khi chủ tài khoản cho phép. Không nhập JSON service account vào trình duyệt. Kiểm tra quyền aiplatform.endpoints.predict và serviceusage.services.use, API, vùng us-central1, quyền model và hạn ngạch dự án. Kiểm tra IAM chưa chứng minh quyền tạo được clip.
4. Bấm **Cho phép kiểm tra Cloud** rồi **Kiểm tra kịch bản**. Chờ thông báo thành công và thời điểm kiểm tra bên cạnh model. Nút **Bật Live** chỉ khả dụng sau khi xác minh thành công. Kiểm tra riêng từng nhóm. Kiểm tra OpenAI chỉ đọc thông tin model, chưa xác minh khả năng tạo nội dung hay số dư. Khởi động lại sẽ tắt quyền. Xem [điều kiện chặn Veo](../architecture/MEDIA_AI_INTEGRATION_PLAN.md) trước khi dùng.
5. Từ bước sản xuất, kiểm tra nội dung, hình được phép gửi, số giây tạo, dự toán và giới hạn còn lại. Mỗi lần gửi cần xác nhận riêng. Xác nhận có hiệu lực tối đa 5 phút và mất hiệu lực nếu dữ liệu liên quan thay đổi. Bấm Hủy để thoát.

## Bảo vệ thông tin xác thực

Dùng [khóa OpenAI](https://platform.openai.com/api-keys) dành cho dự án cá nhân, với quyền và hạn mức phù hợp. Chỉ nhập trên máy tin cậy. Không dán khóa vào chat, URL, JSON, tệp dự án hay bộ nhớ trình duyệt. Không chia sẻ ảnh chụp, HAR hoặc trace chứa thông tin xác thực. Đóng một tab chưa kết thúc phiên. Khi dùng xong, bỏ khóa khỏi phiên. Quên bản trên máy không thu hồi khóa tại nhà cung cấp.

Máy chủ nhận khóa qua X-Key trên loopback khi lưu. Bản mã DPAPI nằm dưới %LOCALAPPDATA%/KhungHinh/Accounts/, tách theo thư mục dự án, ngoài Git và gói sao lưu dự án. Phiên chỉ giữ tham chiếu. Ứng dụng không lưu khóa trong bộ nhớ đệm trình duyệt. Nếu trình duyệt đề nghị lưu mật khẩu, hãy từ chối để tránh có thêm bản sao. Tài khoản Windows là ranh giới bảo vệ. Không dùng chung tài khoản này nếu cần giữ riêng khóa.

**Bỏ khỏi phiên** giữ bản lưu. **Quên trên máy** xóa bản mã khi bạn xác nhận. Lưu lại đúng khóa đang dùng giữ trạng thái Live đã cấp. Đổi khóa hoặc kiểm tra lại sẽ yêu cầu bật Live lại. Nếu Windows không lưu được, ứng dụng báo lỗi và không chuyển sang giữ khóa mới trong phiên. Các kết nối từ phiên bản cũ chỉ còn trong lịch sử và không thể kích hoạt lại. Xem [nguyên tắc kiểm soát](../architecture/AI_ACCESS_CONTROL.md) và [kiểm thử](../development/PHASE13_4_TESTING.md).

## Khi bị gián đoạn

- Nếu thấy **Chưa kiểm tra**, hãy kiểm tra model trước. Thông báo này không có nghĩa là hết hạn mức. Nếu Windows báo lỗi, kiểm tra đúng tài khoản Windows và thư mục dự án trước khi thay khóa.
- Thiếu quyền, 401, 403 hoặc 429 cần kiểm tra tài khoản, quyền model, hạn ngạch hoặc tần suất. Không có cơ chế chuyển model hay tự gửi lại.
- Với Veo đang chờ có mã, chọn **Kiểm tra tác vụ Veo** ở clip tương ứng, kể cả khi lần lấy video trước bị lỗi. Chỉ thực hiện thao tác tra cứu.
- Khi chưa rõ việc gửi hoặc phí thực, kiểm tra lịch sử theo dự án. Chọn đối soát, nhập mã dòng chứng từ và số tiền đã xác minh. Chỉ chọn 0 khi có chứng từ xác nhận không bị tính phí. Không dùng mã API làm bằng chứng. Lịch sử cũ giữ tên nhà cung cấp tại thời điểm phát sinh.
- Khóa đã ghi nhớ của dịch vụ cũ được giữ nguyên trên ổ đĩa. Luồng mới không mở lại hoặc sử dụng chúng. Demo và Portfolio không được kết nối Cloud.
