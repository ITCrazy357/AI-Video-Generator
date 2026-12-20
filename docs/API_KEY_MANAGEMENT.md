> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Veo](MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# Quản lý khóa

Từ Phase 13.3, xem [lưu trong phiên, ghi nhớ bằng Windows và thu hồi](AI_CONNECTION_MANAGEMENT.md). Chuyển provider không chia sẻ khóa. Xóa riêng từng nhà cung cấp để kết thúc cả bản ghi nhớ và bản RAM của phiên hiện tại.

## Quy tắc gốc Phase 04.1

- [Quản lý API](http://127.0.0.1:4286/api-settings.html) dùng được trước khi mở dự án. Phiên chính hiện tắt kết nối thật. Không cần khóa cho các chức năng thủ công.
- Trường password chỉ có thể hiện nội dung đang nhập. Khi đổi provider hoặc gửi, trường này được xóa. Khóa gửi qua X-Key đến POST /access khi lưu hoặc kiểm tra. Không đưa vào model, URL, JSON, project, SQLite, backup, web storage hoặc nhật ký. Không gửi khóa qua chat.
- Cookie kh31 HttpOnly, SameSite=Strict xác định phiên. Cấu hình và khóa nằm trong RAM backend theo phiên và nhóm, dùng qua các dự án trong cùng hồ sơ trình duyệt. Chỉ giải mã bản Windows sau khi người dùng chọn mở khóa đã ghi nhớ. Khởi động lại mất cấu hình phiên. Đóng tab không bảo đảm xóa khóa. Không có cam kết xóa vật lý RAM.
- Để chia sẻ, chọn Dùng chung trong từng nhóm của cùng nhà cung cấp. Nhóm sau có thể để trống ô khóa nếu đã có khóa chung. Nhập khóa mới khi bật chia sẻ thay khóa chung và hủy xác thực trước đó. Bỏ chọn và nhập khóa riêng để ghi đè cho một nhóm. Không chuyển khóa sang provider khác.
- Ngắt kết nối bỏ khóa của nhóm. Khi không còn nhóm nào dùng khóa chung, backend bỏ khóa đó. Thu hồi khóa chung xóa bản dùng chung khỏi phiên, không thu hồi tại nhà cung cấp. Không tự chuyển về MOCK.
- Chỉ sử dụng trên máy tin cậy. Không chia sẻ ảnh hiện khóa, trace, DevTools Network hoặc HAR. Liên kết chính thức được mở chủ động tại [OpenRouter](https://openrouter.ai/settings/keys) và [OpenAI](https://platform.openai.com/api-keys). Không mở tự động hoặc thực hiện thanh toán.
- Chi tiết giao thức và giới hạn trong [AI_ACCESS_CONTROL.md](AI_ACCESS_CONTROL.md).

---

> Tài liệu lịch sử Phase 03.1. Từ Phase 04 ứng dụng mặc định tắt kết nối thật. Hoãn các bước thử thật đến Phase 13.

# Quản lý khóa • Phase 03.1

- Người dùng nhập trực tiếp trong input password tại Cấu hình. Ô này không gắn vào state autosave, không thuộc CreativeBrief và không xuất cùng dự án. Trình duyệt xóa giá trị khỏi ô khi gửi. Không đồng ý lưu khóa vào trình quản lý mật khẩu nếu muốn chỉ giữ trong phiên.
- Khóa đi trong header X-Key của POST /studio op=connect đến 127.0.0.1, không nằm trong URL hay JSON. Backend chỉ đặt Bearer trên các endpoint cố định của nhà cung cấp đã chọn, từ chối chuyển hướng. Không lấy khóa từ biến môi trường. Không nhập khóa vào trường model hoặc nội dung kịch bản.
- backend/text/session.mjs giữ khóa đã xác thực trong Map của tiến trình theo ID dự án và cookie phiên kh31 ngẫu nhiên, HttpOnly và SameSite=Strict. Cookie không chứa khóa. Phản hồi chỉ chứa trạng thái, giá và hạn mức chọn lọc. Các tab cùng hồ sơ có thể chia sẻ kết nối dự án. Không cung cấp chức năng xem lại khóa.
- Ngắt kết nối, Dùng Mock, thay kết nối hoặc khởi động lại máy chủ bỏ tham chiếu tới khóa. Đóng tab có thể vẫn để khóa trong RAM backend tới khi ngắt hoặc dừng máy chủ. Không bảo đảm ghi đè vật lý vùng RAM do runtime quản lý. Không có lưu khóa lâu dài.
- Máy chủ chỉ chạy trên loopback. Đây là ứng dụng cá nhân trên máy tin cậy, không phải dịch vụ nhiều người dùng. Không chia sẻ phiên, proxy, HAR, ảnh chứa khóa, trace hoặc DevTools Network. Nếu nghi ngờ lộ khóa, thu hồi tại nhà cung cấp.
- Lỗi không chuyển tiếp nội dung thô từ provider. Kiểm thử dùng khóa giả sinh trong RAM và kiểm tra SQLite, thư mục tạm, backup, dữ liệu trả về, bộ nhớ web và log không chứa giá trị thử. Không tìm hoặc đọc khóa thật trên máy.
- Không có cơ chế tự đổi model, chuyển sang mock sau lỗi hay gửi lại generation thật. Hủy là ngừng chờ và ngắt kết nối HTTP từ backend. Provider có thể đã xử lý và tính phí.



## Phase 13.1 · Provider và danh mục

Giữ cách nhập khóa theo nhóm ở Phase 04.1. `POST /ai-settings` chỉ trả metadata và từ chối header khóa. Snapshot model, bảng giá, dự toán và nhật ký không chứa secret. Mục Nhà cung cấp hiển thị tình trạng cấu hình. Thời điểm kiểm tra chỉ xuất hiện khi đã thực hiện kiểm tra tương ứng trong phiên. Xác minh tài liệu công khai không tạo quyền chạy bằng tài khoản. Portfolio khóa cấu hình Cloud và khóa người xem. [Kiến trúc](AI_PROVIDER_ARCHITECTURE.md) · [Quyền AI](AI_ACCESS_CONTROL.md)

## Phase 13.2 · Khóa và kích hoạt Text AI

Launcher Local kiểm thử cho phép thực hiện bước kiểm tra kết nối. Khóa đi qua backend Local và ở RAM theo phiên. Người dùng vẫn xác nhận bật Live riêng sau khi kiểm tra model, giá và quyền. Mọi lần tạo nội dung cần thêm bước xác nhận dự toán. Khởi động lại mất kết nối và quyền theo phiên. [Bài thử](LIVE_TEXT_AI_TESTING.md)
