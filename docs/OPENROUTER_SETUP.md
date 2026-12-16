> Tài liệu lịch sử Phase 03.1. Từ Phase 04 ứng dụng mặc định tắt kết nối thật. Hoãn các bước thử thật đến Phase 13.

# Kết nối OpenRouter trong Xưởng biên kịch

1. Chạy Mo-ung-dung.cmd nếu máy chủ chưa chạy. Mở [Test 01 đã chuẩn bị](http://127.0.0.1:4286/studio.html?id=8906421f-2498-4f87-9981-7c6009eb4dd9#settings) trên máy này. Với dự án khác, chọn dự án đang làm → Xưởng biên kịch → Cấu hình.
2. Trong Kết nối AI văn bản, chọn OpenRouter, giữ openai/gpt-4.1-mini. Dòng mock / fixture-v1 ở đầu trang là chế độ đang dùng. Ô Model cần kiểm tra chỉ là lựa chọn dự định.
3. Tạo khóa riêng và đặt hạn mức tại [OpenRouter Keys](https://openrouter.ai/settings/keys). Nhập khóa trực tiếp vào ô API key. Không gửi qua chat, không chép vào mã nguồn, tệp JSON hoặc biến môi trường của ứng dụng.
4. Nhấn Kiểm tra kết nối. Ứng dụng đọc thông tin khóa, kiểm tra model theo quyền tài khoản và tham số hỗ trợ, rồi thử đọc tín dụng. Không gửi yêu cầu tạo nội dung. Nếu chỉ số tín dụng không có, kiểm tra trên trang quản lý tài khoản. Giá và quyền có thể thay đổi.
5. Kiểm tra mục Giới hạn & tham số. Dự án Test 01 đang đặt 0,50 USD, cảnh báo 80%, 3.000 token đầu ra, không retry và một lượt mỗi thao tác. Với dự án cũ, có thể chọn Áp dụng mức thử 0,50 USD. Thao tác này thay cấu hình dự án đó.
6. Chỉ khi sẵn sàng mới bấm Bật Live Mode và xác nhận. Kiểm tra nhãn LIVE MODE • CÓ PHÍ cùng tên model. Chưa tạo nội dung tại bước này.
7. Kéo xuống Thử riêng từng bước, chọn Tạo 3 ý tưởng và đọc hộp xác nhận. Xác nhận sẽ gửi một yêu cầu có thể tính phí. Mở lại Cấu hình để kiểm tra Chi phí văn bản và Nhật ký sử dụng. Không cần dùng Tiếp tục viết.
8. Bấm Ngắt kết nối để bỏ khóa. Dùng Mock để chuyển về dữ liệu mẫu. Khởi động lại backend làm mất phiên. Máy chủ mở bằng KH_TEXT_LIVE=0 sẽ từ chối kiểm tra kết nối, đây là chế độ dành cho kiểm thử cũ.

## Xử lý lỗi

- 401 kiểm tra lại khóa đúng nhà cung cấp. 402 kiểm tra ngân sách, tín dụng và hạn mức khóa. 403 kiểm tra quyền tài khoản, thiết lập quyền riêng tư và model. 404 kiểm tra tên model hoặc endpoint.
- Nếu thiếu JSON Schema, không tự giảm xuống trả văn bản tự do. Chọn model tương thích và kiểm tra lại.
- 429 hoặc 503 có thể kèm thời gian chờ. Không tự gọi lại. Với timeout, hủy hoặc lỗi mạng, đối soát tại [Activity](https://openrouter.ai/activity) trước khi thử tiếp. Không xác nhận thất bại nếu chưa biết kết quả.
- Phản hồi bị từ chối, trống, sai schema, thay đổi ngoài phạm vi hoặc bị cắt không thay bản hợp lệ. Nếu bị cắt, kiểm tra chi phí trước khi tăng trần đầu ra.
- Cửa sổ chế độ riêng tư, hồ sơ khác hoặc dự án khác không dùng lại kết nối cũ.

Xem thêm [Quản lý khóa](API_KEY_MANAGEMENT.md) và [Bảy bài kiểm thử](LIVE_AI_TESTING.md).


## Phase 13.2 · Kết nối Local lần đầu

1. Tạo khóa dành riêng cho Khung Hình và đặt giới hạn chi tiêu của khóa nếu có. [Trang quản lý khóa](https://openrouter.ai/settings/keys)
2. Đóng máy chủ Local cũ nếu đang giữ cổng. Dùng launcher `Mo-kiem-thu-AI-van-ban.cmd`. Mở **Quản lý API → AI văn bản**, chọn OpenRouter, chọn `openai/gpt-4.1-mini`, nhập khóa ở ô mật khẩu và chọn **Kiểm tra kết nối**. Kiểm này dùng GET, xác minh quyền model và Structured Outputs. Không nhập khóa vào chat.
3. Mở **Kiểm thử AI văn bản**. Tạo dự án riêng và trần 0,10 USD. Nạp mẫu TEST 02 sau khi TEST 01 báo kết nối đạt. Bật Live cho phiên rồi xem nội dung, schema và ngân sách. Mỗi lần xác nhận chỉ gửi một lượt.
4. Xem kết quả, usage và chi phí trong lịch sử. Nếu có `UNKNOWN`, tra cứu bằng mã generation trước khi xử lý yêu cầu tiếp theo. Ngắt kết nối hoặc đóng máy chủ sau kiểm thử. [Hướng dẫn thử](LIVE_TEXT_AI_TESTING.md) · [Đối soát](TEXT_AI_COST_MANAGEMENT.md)
