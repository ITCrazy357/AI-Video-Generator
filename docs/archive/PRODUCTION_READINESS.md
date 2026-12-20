# Đánh giá sẵn sàng triển khai

## Định hướng Phase 09.2

Khung Hình phục vụ sản xuất cá nhân và Demo portfolio. Local giữ phạm vi loopback. Demo có allowlist riêng, dữ liệu mẫu công khai, Mock văn bản và bản nháp trong trình duyệt. Image Demo không cần FFmpeg, database, Neon, B2 hay media cá nhân. Profile Local production Phase 09.1 giữ chức năng probe. Kế hoạch nhiều tài khoản và quyền sở hữu theo người dùng đã dừng. [Ranh giới công khai](../architecture/PUBLIC_DEMO_SECURITY.md) · [Chuẩn bị Render](../development/RENDER_DEPLOYMENT.md)

## Kết quả audit Phase 09.1 trước khi đổi định hướng

Có thể dùng profile production để kiểm tra image Linux, biến môi trường, TLS và kết nối PostgreSQL. Profile này chỉ phục vụ `/health` và `/ready` và trả 503 với API, UI, media và SSE. Tại localhost, development và test vẫn phục vụ toàn bộ chức năng. Mở ứng dụng cho người dùng cần xác thực, phân quyền và lưu media bền vững.

Render Free cấp 512 MB RAM và 0,1 CPU. Web service có thể ngủ sau 15 phút rảnh và bỏ dữ liệu trên filesystem khi ngủ, restart hoặc redeploy. Cổng lắng nghe là `0.0.0.0:$PORT`. Dùng free tier làm môi trường kiểm tra hoặc dùng thử có giới hạn. [Giới hạn Free](https://render.com/docs/free) · [Thông số tài nguyên](https://render.com/articles/from-side-project-to-production-scaling-your-first-app) · [Cổng Web Service](https://render.com/docs/web-services)

## Rà mã nguồn

| Phạm vi | Hiện trạng và tác động |
| --- | --- |
| Windows và đường dẫn | Launcher CMD, Explorer và Windows Speech phụ thuộc Windows. Explorer và SAPI có kiểm tra nền tảng. Container Linux dùng FFmpeg, FFprobe và font có dấu. JavaScript xử lý các khóa media dạng đường dẫn tương đối. Thư mục làm việc và binary chọn qua cấu hình. |
| Host, Origin và HTTP | Local tiếp tục giới hạn loopback, kiểm Host và Origin. Production kiểm origin HTTPS cấu hình trước. Hai probe không dựa vào forwarded headers hoặc cookie và không trả thông tin database bí mật. API nghiệp vụ không thể truy cập từ profile production hiện tại. |
| SQLite và SQL | Giữ SQLite schema 7 và các migration cũ. Thay lớp truy cập bằng API bất đồng bộ. Đối chiếu cú pháp tham số, JSON, upsert, thứ tự chèn, khóa ngoại, index, rollback và ID attempt qua PostgreSQL. SQL nghiệp vụ vẫn có một số biểu thức SQLite được ánh xạ tại adapter. |
| Version và nhiều tab | Revision kiểm tra bên trong transaction. Enqueue kiểm tra lại token trong transaction để tránh job trùng khi các yêu cầu chồng nhau. Worker claim/lease dùng transaction. Một advisory lock ghi trên PostgreSQL tạm giữ hành vi tuần tự của SQLite. Cơ chế này chưa đánh giá ở tải nhiều người dùng. |
| LocalStorage và SessionStorage | `ui.js` đọc `khung-1` cho migration cũ và lưu ID gần nhất. Bản nháp dùng bộ nhớ theo tab. Timeline có key theo project/sequence. Các giá trị này không thể dùng làm danh tính hoặc quyền sở hữu. Phase 09.2 cần tách bản nháp theo tài khoản và ràng buộc migration lịch sử vào thao tác được người dùng chọn. |
| Media | Tệp ảnh, video, WAV, bản làm việc, bằng chứng và gói backup lưu trên filesystem. FFmpeg cần byte-range và tệp làm việc. Đã mô tả B2 bằng cấu hình, chưa có adapter truyền dữ liệu B2. Khi làm adapter, giữ object gốc bất biến, dùng bucket private, ánh xạ object key và xác minh checksum trước khi gắn metadata. [Backblaze S3 API](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api) |
| Tác vụ nền | Các hàng đợi video/QC/Timeline giữ lease, heartbeat và trạng thái trên DB, còn hẹn giờ, cache, tiến trình FFmpeg và SSE ở RAM tiến trình. Thử restart worker cục bộ có giới hạn. Khi free service ngủ, không có bảo đảm job sẽ hoàn tất trong một lượt. Production tắt worker. |
| Khóa API | Khóa AI chỉ giữ trong RAM theo cookie và cấu hình phiên, có guard backend. Cookie hiện nhận diện phiên cục bộ và không xác thực tài khoản. Không dùng key thật khi thử. Cần lưu trữ bí mật và thời hạn phiên phù hợp nếu cung cấp chế độ live sau này. |
| Cách ly dữ liệu | Route, media và SSE hiện kiểm phạm vi theo UUID dự án chứ chưa kiểm quyền người dùng. Do đó không đưa giao diện hiện tại ra Internet. Dữ liệu migrate có `owner_user_id` rỗng. |
| Tải bộ nhớ | Ghép/join, decode FFmpeg, upload, JSON base64, ZIP và backup có thao tác filesystem đồng bộ hoặc bộ đệm theo khối. Chưa có SLA cho tác vụ nặng hay tải đồng thời. Probe production độc lập với xử lý media. |

## Kiểm tra vận hành tiếp theo

Phase 09.3 dùng image Demo để xác minh health, origin HTTPS, media Range và quyền repository trên Render. FFmpeg và dữ liệu sản xuất tiếp tục chạy trong Local. Xem [Deployment Plan](DEPLOYMENT_PLAN.md).
