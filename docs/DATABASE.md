# Cơ sở dữ liệu

Tệp data/khung.sqlite, WAL, synchronous FULL, foreign_keys ON, busy_timeout 5000 ms. Migration backend/migrations/001.sql chạy trong transaction. PRAGMA user_version = 1. Thêm bước mới cuối danh sách migrations, không sửa migration đã phát hành. Từ chối mở schema mới hơn. Sao lưu trước nâng cấp. Khôi phục bằng bản sao tương ứng thay vì hạ phiên bản tại chỗ.

```mermaid
erDiagram
 projects ||--|{ scripts : revisions
 projects ||--o{ scenes : contains
 projects ||--o{ assets : owns
 scenes ||--|{ scene_versions : history
 assets o|--o{ scene_versions : video
 scene_versions ||--o{ generation_jobs : version
 assets o|--o{ generation_jobs : result
 generation_jobs ||--o{ generation_attempts : attempts
 generation_jobs ||--o| usage_logs : cost
 scripts ||--o{ project_snapshots : captures
 projects {
  TEXT id PK
  TEXT title
  TEXT status
  INTEGER rev
  TEXT created
  TEXT updated
 }
 scripts {
  TEXT project PK,FK
  INTEGER rev PK
  TEXT doc
  TEXT created
 }
 scenes {
  TEXT id PK
  TEXT project FK
  INTEGER position
 }
 scene_versions {
  TEXT id PK
  TEXT project FK
  TEXT scene FK
  TEXT doc
  TEXT asset FK
  TEXT created
 }
 assets {
  TEXT id PK
  TEXT project FK
  TEXT path
 }
 generation_jobs {
  TEXT id PK
  TEXT project FK
  TEXT scene FK
  TEXT version FK
  TEXT provider
  TEXT model
  TEXT external
  TEXT request
  TEXT status
  INTEGER retries
  TEXT created
  TEXT updated
  TEXT error
  TEXT output FK
  REAL cost
 }
 generation_attempts {
  INTEGER id PK
  TEXT job FK
  TEXT kind
  TEXT created
  TEXT result
 }
 usage_logs {
  TEXT job PK,FK
  REAL cost
  TEXT created
 }
 project_snapshots {
  TEXT id PK
  TEXT project FK
  INTEGER rev FK
  TEXT created
  TEXT checksum
 }
 legacy_imports {
  TEXT hash PK
  TEXT ids
  TEXT created
 }
```

## Lý do thiết kế

- Chín bảng nghiệp vụ và legacy_imports riêng để chống chạy lại cùng một lô dự án đã chuẩn hóa. Hash bỏ qua index, giữ thứ tự và các dự án trùng tên có chủ ý. Nếu người dùng sửa bản cũ hoặc đổi thứ tự, lô thay đổi có thể tạo bản sao. Không so khớp bằng tên.
- scripts.doc là JSON đầy đủ của từng revision, gồm cấu hình, lời, prompt, đường dẫn và ID phiên bản đang chọn. projects.rev trỏ logic tới bản mới nhất. scene_versions.doc lưu nội dung từng cảnh cùng thông tin lần dựng nếu có. Đánh đổi dung lượng để phục hồi chính xác và đọc lại JSON Phase 01. Chưa cắt giảm lịch sử.
- Bảng STRICT, CHECK trạng thái, JSON, vị trí, chi phí. UNIQUE theo dự án cho vị trí và đường dẫn. Khóa ngoại ghép ngăn gắn tác vụ vào phiên bản của dự án khác. Chỉ mục trạng thái, snapshot và attempt. Một tác vụ chưa kết thúc cho mỗi cảnh và một lần SUBMIT cho mỗi job. retries đếm số lần poll sau lần đầu.
- assets lưu đường dẫn tương đối, loại media hiện xác định theo thư mục. Không ghi blob video. SHA-256 lưu trong manifest khi sao lưu. Chi phí không biết để NULL. Mốc thời gian ISO UTC.
- Snapshot tham chiếu revision. checksum khác NULL chỉ bản kèm media. generation_jobs.version trỏ đầu vào khi chờ và phiên bản kết quả khi xong. Lần gửi vẫn có request bất biến trong job.
- ACTIVE, ARCHIVED, DELETED lần lượt là đang làm, lưu trữ và thùng rác. Phục hồi luôn về ACTIVE. Không có API xóa vật lý.
