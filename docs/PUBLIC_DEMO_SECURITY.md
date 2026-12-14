# An toàn của Demo công khai

Demo router mặc định 404. Cho phép GET/HEAD `/`, `/health`, `/ready`, `/demo/config`, các module giao diện được liệt kê và sáu tài nguyên có phiên bản trong `/portfolio-media/`. Tài nguyên tĩnh được đọc một lần khi khởi động, giới hạn tổng 8 MiB và phục vụ với ETag, Cache-Control và Range đơn cho audio/video. Probe không phụ thuộc Host. Các route ứng dụng khớp Host cấu hình.

POST duy nhất là `/demo/mock`. Body JSON tối đa 4096 byte, ý tưởng tối đa 500 ký tự, tiêu đề 80 ký tự, thể loại và bước xử lý theo enum. Từ chối trường ngoài giao thức và header khóa. Origin phải trùng cấu hình. Rate limit 30 yêu cầu mỗi phút mỗi địa chỉ kết nối, tối đa 1024 bộ đếm trong RAM. Khi chạy sau proxy, các khách có thể chia sẻ hạn mức của proxy. Chưa tin forwarded headers. Request timeout 10 giây. CSP same-origin, cấm nhúng frame, cấm camera và mic.

Demo không nạp module router Local, DB hay worker. Image Docker Demo đóng gói đường dẫn tường minh và chạy bằng user node. File nhạy cảm, database, log, backup và dự án cá nhân nằm ngoài image Demo. Tài nguyên công khai được xem là dữ liệu distributable. Phần kiểm thử gồm request đúng/sai mode, thao tác khóa, viết vượt giới hạn, yêu cầu tệp ngoài allowlist, hai profile, restart, đóng storage và kiểm media Range.
