# Kế hoạch triển khai Khung Hình

## Kiến trúc dự kiến

GitHub Private cấp quyền đọc repository cho Render. Render chạy image Docker Node.js và phục vụ HTML/CSS/JS hiện tại cùng API same-origin. Neon lưu quan hệ và lịch sử. Backblaze B2 lưu media bất biến trong bucket private. FFmpeg lấy đầu vào theo object key, xử lý ở scratch và ghi lại đầu ra qua cùng hợp đồng media. Render Free phù hợp cho kiểm thử web/API có tải nhỏ và có thể mất tiến trình hoặc disk local khi ngủ. [Render Free](https://render.com/docs/free) · [Neon pooling](https://neon.com/docs/connect/connection-pooling) · [B2 S3](https://www.backblaze.com/docs/cloud-storage-s3-compatible-api)

## Trình tự mở dịch vụ

1. Kiểm tra quyền GitHub Private và kết nối chỉ đọc cho Render. Giữ auto-deploy tắt trong lần thử đầu. Phase 09.1 lưu tại workspace.
2. Tạo staging Neon khi được duyệt. Dùng kết nối trực tiếp có TLS cho schema, dump/restore và migration. Dùng pool nhỏ cho Node. Chạy kiểm thử backup và kiểm tra checksum với dữ liệu thử trước khi cân nhắc chuyển dữ liệu thật.
3. Hoàn thiện xác thực và quyền theo tài khoản trong Phase 09.2. Kiểm quyền cho JSON, media, Range requests, SSE, backup, xuất file và job. Chỉ chủ dự án hoặc quyền được cấp mới có thể dùng.
4. Hoàn thiện adapter B2, giữ bucket private, giới hạn khóa theo bucket/prefix, chính sách dung lượng, xác minh checksum và TTL cho tệp làm việc/tải xuống. Chạy thử lỗi mất kết nối, thiếu object, lỗi retry và restart.
5. Đo tải staging dựa trên thời gian cần cho cảnh 12 giây, 5 phút, upload, waveform, cache và thời gian chờ hàng đợi. Đặt quota và giới hạn worker theo số đo. Có thể đưa worker nặng sang dịch vụ riêng nếu tài nguyên hoặc sleep của Render Free gây gián đoạn.
6. Chỉ mở đường nghiệp vụ sau khi có kết quả kiểm thử tenant isolation, recovery drill, cảnh báo job treo và quyết định về chi phí. Trong profile hiện tại chỉ `/health` và `/ready` mở. Dùng `/ready` làm probe nếu staging cần kiểm database.

## Quay lại phiên bản trước

Giữ kết xuất PostgreSQL và nguồn SQLite bất biến cho cửa sổ rollback. Dừng ghi trước khi đổi môi trường, đối chiếu migration và hàng đợi, rồi chuyển origin/database theo checkpoint. Không dùng ephemeral filesystem làm nơi lưu duy nhất của media hay backup. Giữ Live Mode tắt trong các lần diễn tập này.
