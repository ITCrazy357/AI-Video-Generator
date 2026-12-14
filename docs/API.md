# API cục bộ

Địa chỉ mặc định http://127.0.0.1:4286. GET /health trả hasFF, provider và schema. GET /, /index.html, /ui.js và MP4 hợp lệ hỗ trợ giao diện. Media chỉ từ demo/1..3.mp4, output/UUID.mp4 hoặc storage/UUID/videos|exports/UUID.mp4.

Các thao tác dưới đây dùng POST /tên, Content-Type application/json và Origin trùng địa chỉ ứng dụng. Giới hạn body dưới 16 triệu ký tự. Chỉ gửi X-Key khi sử dụng tích hợp AI đã bật riêng. Không dùng khóa trong JSON.

| Đường dẫn | Body | Kết quả |
| --- | --- | --- |
| /list | {} hoặc {q} | Danh sách gồm cả lưu trữ và thùng rác, tìm theo tên |
| /get | {id} | Dự án, shots, jobs và missing |
| /create | {doc} | Tạo hoặc nhập JSON thành dự án mới |
| /save | {id,rev,doc} | Lưu nội dung, giữ đường dẫn và ID từ server |
| /rename | {id,rev,title} | Đổi tên |
| /duplicate | {id,rev} | Sao chép nội dung hiện hành, ID mới, không chạy lại job |
| /archive, /delete, /restore | {id,rev} | Đổi trạng thái, trả dự án |
| /migrate | {raw} | raw là chuỗi khung-1. Trả ids, checksum và index ban đầu hoặc repeated |
| /history | {id} | Danh sách scripts và versions |
| /script | {id,rev} | Nội dung một revision |
| /select | {id,rev,version} hoặc {id,rev,script} | Chọn UUID phiên bản cảnh hoặc số revision cũ của kịch bản |
| /start | {id,rev,scene,token} | UUID cảnh và UUID chống gửi trùng. Trả dự án có job |
| /poll | {id,job} | Kiểm tra mã nội bộ, không gửi lệnh tạo mới |
| /reconcile | {id,rev,job,external,confirmed:true} | UNKNOWN sang RUNNING nếu có mã, CANCELLED nếu đã xác nhận chưa gửi |
| /join | {id,rev} | Ghép theo thứ tự đã lưu, trả dự án có final |
| /snapshot, /backup | {id,rev} | ID snapshot hoặc bản có media, thư mục và checksum |
| /snapshots | {id} | Liệt kê bản sao |
| /recover | {id,snapshot,verify} | true chỉ kiểm tra, false hoặc bỏ qua tạo bản mới |
| /database-backup | {} | Đường dẫn SQLite và SHA-256 |
| /ideas, /write | {idea,style,ratio,secs,count,audio} | Tích hợp cũ, không khả dụng trong mock |

Ví dụ doc tối thiểu có một cảnh

```json
{"title":"Mưa","idea":"Đầu mùa","ratio":"16:9","secs":4,"count":1,"audio":false,"shots":[{"beat":"Mây","line":"Mưa đến","prompt":"Clouds"}]}
```

shots có thể rỗng trước khi soạn. Khi có cảnh số phần tử phải bằng count từ 1 đến 30. secs nhận 4, 6, 8. ratio nhận 9:16 hoặc 16:9. Gửi rev mới nhất nhận từ máy chủ. Lỗi trả JSON có error, 400 khi dữ liệu sai, 404 khi thiếu tài nguyên, 409 khi tranh chấp, 500 khi lỗi nội bộ. Khi mất phản hồi /start, đọc lại /get và đối soát trước khi tạo mới.
