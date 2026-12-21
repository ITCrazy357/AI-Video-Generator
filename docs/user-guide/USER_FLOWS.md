# Luồng sử dụng trên Windows

## Mở ứng dụng

Cần Node.js từ 22.16 có SQLite backup. Đặt ffmpeg.exe và ffprobe.exe trong thư mục tools/ cạnh app.mjs hoặc thêm hai lệnh vào PATH. Có thể chỉ định đường dẫn khác trong [cấu hình môi trường](../development/ENVIRONMENT_SETUP.md). Nhấp đúp **Mo-ung-dung.cmd** và giữ cửa sổ lệnh mở. Nếu cần, mở [ứng dụng trên máy](http://127.0.0.1:4287/). Dừng bằng Ctrl+C sau khi lưu và chờ tác vụ hoàn tất.

## Dự án

**Dự án** là màn hình mở đầu. Menu từng thẻ có đổi tên, sao lưu, phục hồi thành bản mới, nhân bản và lưu trữ. **Tiếp tục** mở lại bước đã lưu. Dùng Ctrl+K để chuyển nhanh giữa Dự án, Tạo video và Cài đặt. Nếu có xung đột, giữ tab hiện tại, sao chép phần chưa lưu trước khi tải lại. Không ghi đè bản mới hơn từ tab khác.

## Kịch bản

Chọn **Tạo video**. Dán văn bản hoặc mở TXT, mỗi dòng là một cảnh. Dùng dạng `Lan: Xin chào` để tách vai. Chọn **Dùng nguyên văn**, sửa và sắp xếp từng cảnh. Khi nhập ý tưởng, nút xem dự toán mới bắt đầu luồng OpenAI. Thời lượng tính theo giây, ví dụ 120 hoặc 180. Tỷ lệ khởi đầu là 9:16, có thể chọn 16:9.

Sau khi duyệt, sao chép hoặc tải lời đọc cho toàn phim hoặc riêng một vai. Đặt chỉ dẫn trong ngoặc vuông hoặc ô Cách đọc. Những cụm như (thì thầm) và (nghỉ 2 giây) được bỏ khi xuất. Phần nội dung trong ngoặc tròn thông thường vẫn được giữ. Kiểm tra bản sạch trước khi lồng tiếng. File hướng dẫn và kịch bản giữ thông tin diễn xuất. Có thể nhập giọng trước khi mua clip.

## Hình ảnh và clip

- Tải ảnh, chọn lại tư liệu trong dự án hoặc tạo ảnh với OpenAI. Đánh dấu từng ảnh đã duyệt được phép dùng làm tham chiếu. Nhập chi tiết nhận diện, trang phục và bối cảnh. Việc tham chiếu không bảo đảm nhân vật giống tuyệt đối.
- Có clip sẵn thì chuyển thẳng sang nhập. Với từng cảnh, có thể thêm nhiều clip, chỉnh giây sử dụng và chọn lại bản cũ. Tải clip sạch sau khi duyệt. FFmpeg từ ảnh tạo clip tĩnh khi bạn chọn rõ.
- Kling 3.0 dùng ảnh đầu PNG hoặc JPEG đã duyệt, đúng tỷ lệ dự án, mỗi chiều ít nhất 300 px và tối đa 8 MiB. Nhập chuyển động và góc máy bằng tiếng Anh. Chọn **Dự toán Kling** để xem ảnh, mô tả, thời lượng và chi phí. Mỗi clip tạo dài 3–15 giây, làm tròn lên giây nguyên. Ví dụ, dùng 4,2 giây trong bản dựng cần tạo 5 giây. Với cảnh dài hơn 15 giây, hãy chia thành nhiều clip.
- Chọn **Kiểm tra tác vụ Kling** để lấy kết quả theo mã đã lưu. Xem và duyệt từng clip. Sau khi khởi động lại, mở khóa Kling, kiểm tra và bật Live cho video trước khi tra cứu. Khi chưa rõ phí, mở [Cài đặt](AI_CONNECTION_MANAGEMENT.md) để đối soát.

## Lồng tiếng và xuất

**FFmpeg** nhận một tệp toàn phim hoặc tối đa 100 tệp MP3, WAV, M4A. Nghe lại, chỉnh thứ tự và xác nhận. Khi số tệp bằng số cảnh, **Khớp hình theo giọng** dùng thời lượng từng tệp. Trường hợp khác chia thời gian theo tỷ lệ các clip. Có thể chỉnh lại giây trong bước Clip. Hệ thống chặn lời dài hơn hình. Giữ khung cuối tối đa 2 giây mỗi clip cần xác nhận. Để làm tiếp sau, chọn **Chờ tôi nhập giọng**. **Xuất không lời** bỏ giọng nhập, vẫn tôn trọng nhạc và lựa chọn giữ tiếng gốc.

Phụ đề mặc định ước lượng theo cảnh, có thể nhập và sửa SRT/VTT. Không có căn từng từ hoặc đồng bộ khẩu hình. Chọn **Dựng và xem MP4**, chờ kiểm tra xong rồi tải MP4 và SRT riêng.

**CapCut** cho tải clip đã duyệt hoặc bộ tư liệu ngay từ bước Clip. Kiểm tra nhãn **Chưa đủ cảnh** và tệp HUONG-DAN.txt. Giải nén tất cả ZIP vào cùng thư mục. Nhập 01-clips theo tên và cắt theo thu-tu-canh.csv. Tư liệu bổ sung gồm ảnh, tiếng, phụ đề và nội dung nếu có. Trường hợp một tệp vượt giới hạn, mở thư mục được báo trong kho KH_HOME. Không cần cài CapCut để lấy tệp.

Trong lúc FFmpeg chạy, chọn **Hủy dựng phim** để dừng riêng lần dựng đó. Các nguồn đã duyệt vẫn còn. Khi thiếu công cụ, vẫn mở được dự án, tải lời đọc và phim đã xuất. Nếu đã nhập giọng cho từng cảnh, thời điểm chuyển cảnh được tính từ tổng số mẫu âm thanh để tránh lệch dần.

## Portfolio

Các trang nhiều công cụ và tour 9 bước dành cho [Portfolio](PORTFOLIO_GUIDE.md). Phiên Demo dùng Mock có nhãn. Bản công khai không nhận khóa hoặc gửi yêu cầu Cloud.
