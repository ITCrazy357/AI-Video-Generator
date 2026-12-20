# Kết nối AI trên máy cá nhân

Mở `Mo-ung-dung.cmd` và chọn [Cài đặt](http://127.0.0.1:4286/api-settings.html). Có thể bỏ qua toàn bộ bước này để nhập kịch bản, ảnh, clip và giọng đọc, dựng bằng FFmpeg hoặc tải tư liệu CapCut.

1. Chọn dự án và đặt trần USD cùng số yêu cầu tối đa đang chờ xử lý hoặc đối soát. Sổ giữ ngân sách nội bộ, không phản ánh số dư tài khoản.
2. **OpenAI** dùng một khóa trực tiếp. Chỉ nhập trong ô mật khẩu trên máy cá nhân. Chọn dùng chung cho ảnh nếu muốn. Sau khi lưu, ô trống và trạng thái hiện **Đã lưu khóa**. RAM theo phiên là mặc định. Ghi nhớ và mở khóa DPAPI cần lựa chọn rõ. Bỏ khỏi phiên khác với quên trên máy.
3. **Google Veo** dùng [Application Default Credentials](https://docs.cloud.google.com/sdk/gcloud/reference/auth/application-default/print-access-token) qua gcloud trên máy chủ. Đặt KH_GOOGLE_PROJECT từ môi trường khởi động, xác thực bằng `gcloud auth application-default login` khi chủ tài khoản cho phép. Không nhập JSON service account vào trình duyệt. Kiểm tra quyền aiplatform.endpoints.predict và serviceusage.services.use, API, vùng us-central1, quyền model và hạn ngạch dự án. Kiểm tra IAM chưa chứng minh quyền tạo được clip.
4. Cho phép kiểm tra Cloud rồi kiểm tra riêng kịch bản, hình ảnh, video. Kiểm tra OpenAI chỉ đọc thông tin model. Chủ động bật Live theo từng tác vụ. Khởi động lại sẽ tắt quyền. Xem [điều kiện chặn Veo](../architecture/MEDIA_AI_INTEGRATION_PLAN.md) trước khi dùng.
5. Từ bước sản xuất, kiểm tra nội dung, hình được phép gửi, số giây tạo, dự toán và giới hạn còn lại. Mỗi lần gửi cần xác nhận riêng. Xác nhận có hiệu lực tối đa 5 phút và mất hiệu lực nếu dữ liệu liên quan thay đổi. Bấm Hủy để thoát.

## Bảo vệ thông tin xác thực

Dùng [khóa OpenAI](https://platform.openai.com/api-keys) dành cho dự án cá nhân, với quyền và hạn mức phù hợp. Chỉ nhập trên máy tin cậy. Không dán khóa vào chat, URL, JSON, tệp dự án hay bộ nhớ trình duyệt. Không chia sẻ ảnh chụp, HAR hoặc trace chứa thông tin xác thực. Đóng một tab chưa kết thúc phiên. Khi dùng xong, bỏ khóa khỏi phiên. Quên bản trên máy không thu hồi khóa tại nhà cung cấp.

Máy chủ nhận khóa qua X-Key trên loopback. Kho Windows nằm ngoài dữ liệu dự án, không đi theo gói sao lưu. Sau khi khởi động lại cần tự mở khóa đã ghi nhớ. Các kết nối từ phiên bản cũ chỉ còn trong lịch sử và không thể kích hoạt lại. Xem [nguyên tắc kiểm soát](../architecture/AI_ACCESS_CONTROL.md) và [kiểm thử](../development/PHASE13_4_TESTING.md).

## Khi bị gián đoạn

- Thiếu quyền, 401, 403 hoặc 429 cần kiểm tra tài khoản, quyền model, hạn ngạch hoặc tần suất. Không có cơ chế chuyển model hay tự gửi lại.
- Với Veo đang chờ có mã, chọn **Kiểm tra tác vụ Veo** ở clip tương ứng, kể cả khi lần lấy video trước bị lỗi. Chỉ thực hiện thao tác tra cứu.
- Khi chưa rõ việc gửi hoặc phí thực, kiểm tra lịch sử theo dự án. Chọn đối soát, nhập mã dòng chứng từ và số tiền đã xác minh. Chỉ chọn 0 khi có chứng từ xác nhận không bị tính phí. Không dùng mã API làm bằng chứng. Lịch sử cũ giữ tên nhà cung cấp tại thời điểm phát sinh.
- Khóa đã ghi nhớ của dịch vụ cũ được giữ nguyên trên ổ đĩa. Luồng mới không mở lại hoặc sử dụng chúng. Demo và Portfolio không được kết nối Cloud.
