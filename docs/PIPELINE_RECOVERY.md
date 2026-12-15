# Khôi phục lần sản xuất

Kho SQLite và thư mục media cùng chứa các dữ liệu cần thiết để tiếp tục đúng phiên bản. Worker đọc checkpoint khi khởi động, xử lý lease hết hạn và dùng token cũ để kiểm tra job con. Trạng thái UNKNOWN yêu cầu xác nhận đã đối soát.

```mermaid
flowchart TD
 A[Khởi động Local] --> B[Đọc SQLite và công đoạn chưa xong]
 B --> C{Lease hết hạn?}
 C -->|Có| D[Thu hồi lease]
 C -->|Chưa| E[Chờ heartbeat hoặc lease hết hạn]
 D --> F{Có checkpoint?}
 F -->|Có| G[Đọc trạng thái job con theo ID]
 F -->|Chưa| H[Chạy bằng token xác định]
 G --> I{Kết quả đã rõ?}
 I -->|Có| J[Kiểm tra artifact rồi tiếp tục]
 I -->|Chưa| K[Đối soát thủ công]
```

Sao lưu đủ lần chạy bằng lệnh bên dưới. Dùng **Tạm dừng** và dừng hẳn tiến trình ứng dụng trước khi chép kho nguồn để cố định metadata và media. Đích phải là thư mục mới, nằm ngoài nguồn. Công cụ kiểm SHA-256 từng tệp, toàn vẹn SQLite và khóa ngoại. Khởi động kho phục hồi qua KH_HOME rồi tiếp tục lần chạy.

```powershell
node scripts/pipeline-backup.mjs capture <KH_HOME> <thu-muc-sao-luu-moi>
node scripts/pipeline-backup.mjs restore <thu-muc-sao-luu> <KH_HOME-moi>
```

Bản sao theo dự án từ giao diện cũ giữ nội dung dự án, storyboard, Timeline và media theo phạm vi cũ. Để tiếp tục điều phối với đúng run ID, hãy dùng bản sao toàn kho. PostgreSQL cần sao lưu database và media cùng mốc với công cụ vận hành riêng.
