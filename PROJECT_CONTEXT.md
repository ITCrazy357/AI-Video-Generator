# Khung Hình

## Mục tiêu

Tạo video nhiều thể loại từ ý tưởng người dùng hoặc đề xuất AI. Người dùng có thể duyệt kịch bản, hồ sơ nhân vật và bối cảnh, storyboard, prompt hình ảnh và chuyển động, rồi sửa và dựng lại từng cảnh. Đích cuối là phim có kiểm tra liên tục giữa các cảnh, âm thanh, lồng tiếng và phụ đề.

## Kiến trúc hiện tại

Ứng dụng một người dùng trên Windows, tại http://127.0.0.1:4286/. Không cần cài gói npm để chạy ứng dụng.

| Thành phần | Trách nhiệm |
| --- | --- |
| Mo-ung-dung.cmd | Chọn Node.js 22+ và chạy app.mjs từ thư mục dự án |
| app.mjs | HTTP bằng thư viện chuẩn Node.js, phục vụ UI, đọc từng phần MP4, chuyển tiếp yêu cầu AI và chạy FFmpeg |
| index.html và ui.js | HTML, CSS và JavaScript thuần. Quản lý dự án, thẻ cảnh, chỉnh prompt, xem clip, theo dõi tác vụ, nhập/xuất JSON và tạo SRT |
| demo/ và output/ | Ba clip mẫu cố định và tệp sinh ra trên đĩa. Clip tải về được kiểm tra dấu ftyp trước khi đổi tên từ .part |
| tests/phase01.mjs | Kiểm thử Chrome qua Playwright, kiểm tra khung hình bằng FFmpeg |

## Luồng dữ liệu

Trình duyệt lưu danh sách projects và chỉ số index trong localStorage với khóa khung-1 theo đúng địa chỉ và hồ sơ trình duyệt. Dự án có title, idea, style, ratio, count, secs, audio, guide, shots và có thể có final. Mỗi cảnh có beat, line, prompt, có thể có job và file. JSON sao lưu một dự án cùng đường dẫn tương đối. Cần giữ cả demo và output khi chuyển máy. Chưa có cơ sở dữ liệu hoặc đồng bộ giữa các trình duyệt.

Mỗi dự án dùng chung tỷ lệ 9:16 hoặc 16:9, từ 1 đến 30 cảnh, mỗi cảnh 4, 6 hoặc 8 giây. Đổi cấu hình khi đã có cảnh sẽ hỏi tạo bản mới. SRT lấy line theo khoảng thời gian của cảnh, bỏ lời trống. Sửa prompt chỉ thay đổi văn bản đến khi dựng lại.

- GET /health trả hasFF theo kết quả kiểm tra lúc khởi động. Cần khởi động lại nếu thay FFmpeg.
- POST /join nhận danh sách clip nội bộ theo thứ tự. FFmpeg concat và sao chép luồng, bỏ âm thanh khi audio tắt. Cần đầu vào tương thích. Chưa chuẩn hóa clip khác codec, kích thước hay luồng tiếng.
- POST /ideas và /write có mã gọi OpenRouter với openai/gpt-4o-mini. Kịch bản, quy tắc chung và cảnh được yêu cầu trong một lượt viết.
- POST /start và /poll có mã tạo, theo dõi và tải video với google/veo-3.1-lite qua OpenRouter. Trình duyệt điều phối tuần tự. Dừng chờ không hủy tác vụ từ xa. Khóa lấy từ ô nhập và gửi qua X-Key tới máy chủ cục bộ. Không lưu khóa trong mô hình dự án.

Tên model trên phản ánh cấu hình trong mã. Chưa xác minh khả năng truy cập hoặc phản hồi thực tế. Hiện có thẻ cảnh văn bản và clip, chưa có storyboard bằng ảnh riêng, hồ sơ nhân vật có cấu trúc, kiểm tra nhất quán tự động, giọng đọc hay trộn âm.
