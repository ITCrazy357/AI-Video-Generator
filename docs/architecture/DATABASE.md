# Cơ sở dữ liệu

Phase 14 không khởi tạo sổ phí của khách và không đổi schema dự án. Bộ thử vẫn kiểm tra khả năng đọc, ràng buộc và chống ghi trùng trên PostgreSQL tạm.

Portfolio 13.4.4 dùng PostgreSQL riêng cho hạn mức, tách khỏi kho dự án. Migration 1 trong `backend/ai/portfolio-ledger.mjs` kiểm tra checksum ở `kh_trial_schema`. Bảng `kh_trial_reservations` chỉ lưu token UUID duy nhất, mã khách UUID do máy chủ cấp, số tiền theo phần tỷ USD và thời điểm. Sau khi mở lại, máy chủ cộng toàn bộ khoản đã giữ. Không thay sổ bằng database trống trong cùng đợt. Khi mất sổ, giữ OpenAI tắt cho đến khi phục hồi và đối chiếu toàn bộ khoản đã gửi. SQLite và media của từng khách vẫn là dữ liệu tạm.

Tệp data/khung.sqlite, WAL, synchronous FULL, foreign_keys ON, busy_timeout 5000 ms. Migration backend/migrations/001.sql chạy trong transaction. Ban đầu PRAGMA user_version = 1, sau 002.sql là 2. Thêm bước mới cuối danh sách migrations, không sửa migration đã phát hành. Từ chối mở schema mới hơn. Sao lưu trước nâng cấp. Khôi phục bằng bản sao tương ứng thay vì hạ phiên bản tại chỗ.

```mermaid
erDiagram
 projects ||--o{ library_versions : changes
 library_versions ||--o{ reference_images : introduces
 assets ||--o| reference_images : file
 projects ||--|{ scripts : revisions
 projects ||--o{ scenes : contains
 projects ||--o{ assets : owns
 scenes ||--|{ scene_versions : history
 assets o|--o{ scene_versions : video
 scene_versions ||--o{ generation_jobs : version
 assets o|--o{ generation_jobs : result
 generation_jobs ||--o{ generation_attempts : attempts
 generation_jobs o|--o| usage_logs : cost
 projects ||--o{ usage_logs : requests
 scripts o|--o{ usage_logs : tracks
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
  TEXT id PK
  TEXT job FK
  TEXT project FK
  INTEGER rev FK
  TEXT operation
  TEXT step
  TEXT provider
  TEXT model
  TEXT status
  INTEGER input_tokens
  INTEGER output_tokens
  INTEGER total_tokens
  INTEGER elapsed_ms
  REAL estimate
  TEXT meta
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


## Migration 002

Giữ 10 bảng. Không sửa 001.sql. Trước khi nâng database v1, sao lưu SQLite dưới data/backups/pre-v1-UUID.sqlite và kiểm tra integrity_check, foreign_key_check cùng SHA-256. Quá trình chuyển bảng usage_logs nằm trong transaction. Job video cũ giữ nguyên id, số tiền và thời gian. Dòng văn bản có job NULL, khóa chính id là UUID yêu cầu. Chỉ mục theo project và operation, tối đa một lượt GENERATING mỗi dự án. Bản ghi có thể FAILED hoặc UNKNOWN mà không tạo revision mới.

Trường scripts.doc.studio tái sử dụng lịch sử hiện có. Mỗi lần thay đổi ghi parent, created và reason. Lần gọi mô hình ghi thêm cấu hình, model, provider, promptVersion và request. Tra cứu usage_logs theo request để xem token, cost và thời gian. Tài liệu cũ thiếu studio được khởi tạo trong bộ nhớ tới lần ghi đầu tiên. Không tạo lại ID cảnh video để biểu diễn cảnh nội dung.

## Phase 03.1 • AI văn bản

Giữ SQLite schema 2. usage_logs.estimate ghi ước tính nếu có giá. meta.hold ghi khoản dự phòng, meta.price lưu thông tin giá. Bản cũ dùng estimate làm dự phòng khi thiếu hold. Xem nguồn từng bước trong origins. Cấu hình provider được lưu trong dự án, khóa và cookie không được ghi vào SQLite. Khởi động lại cần kết nối và kích hoạt lại.

## Migration 003 • SQLite v3

- library_versions có khóa chính (project, seq), khóa ngoại project tới projects, chỉ mục (project, changed, seq). changed là UUID ổn định trong phạm vi dự án. doc là JSON của riêng hồ sơ gồm type, name, version, source, fields, refs, locks, links, prompts, archived. Không sửa dòng trước. Tái dựng hiện trạng bằng dòng cuối mỗi UUID.
- reference_images có khóa (project, image), FK (project, asset) đến assets và (project, seq) đến library_versions. Chỉ mục (project, seq). Lưu mime, width, height, bytes, sha. Đường dẫn tương đối ở assets.path.
- project_snapshots.library_seq chốt mốc khôi phục, 0 cho bản cũ. rev riêng của kịch bản không đổi khi chỉnh hồ sơ. Kiểm tra liên kết trong JSON tại tầng ứng dụng theo dự án, bản duyệt và ID cảnh, không có FK SQL bên trong JSON. Dùng chung bảng cho năm loại thay vì nhân năm bảng có vòng đời giống nhau. Tổng 12 bảng ứng dụng.
- Chỉ thay đổi bằng migration mới. Chi tiết [003.sql](../../backend/migrations/003.sql).


## Schema 4 • 004.sql

13 bảng sau nâng cấp. Bản sao pre-v3-UUID.sqlite và SHA-256 được tạo trước migration. ERD bổ sung như sau.

```mermaid
erDiagram
 PROJECTS ||--o{ SCRIPTS : versions
 SCRIPTS ||--o{ STORYBOARD_VERSIONS : source
 PROJECTS ||--o{ PROJECT_SNAPSHOTS : checkpoints
 PROJECTS ||--o{ LIBRARY_VERSIONS : assets
 PROJECTS ||--o{ REFERENCE_IMAGES : references
 STORYBOARD_VERSIONS {
  TEXT project PK,FK
  INTEGER seq PK
  TEXT board
  INTEGER version
  INTEGER script FK
  TEXT created
  TEXT status
  TEXT title
  BLOB doc
 }
 PROJECT_SNAPSHOTS {
  TEXT project FK
  INTEGER board_seq
 }
```

FK (project,script) trỏ scripts(project,rev). Unique (project,board,version) và index board_source(project,script,board). Snapshot dự án dùng board_seq làm mốc. Bản cũ mặc định 0.

doc là JSON gzip gồm options, shots, trash và prices. Lớp, liên kết, ghi đè tài sản, phụ thuộc khung và phiên bản prompt đi cùng shot. Ảnh nằm ngoài BLOB. Các liên kết trong JSON kiểm tra bằng mã khi lưu. Manifest dựng theo phiên bản khi xuất. Cách này giảm số bảng phải phục hồi cùng lúc. Đổi lại mỗi lần lưu ghi cả bảng nén và truy vấn theo shot cần giải nén.

## Schema 5 • 005.sql

17 bảng. Migration tái tạo generation_jobs, generation_attempts và usage_logs để hỗ trợ FK batch, trạng thái mới và schema cảnh cũ. Giữ ID và hàng cũ. Thêm generation_batches, video_versions, video_imports và production_preferences. Bản sao schema 4 có SHA-256 trước khi nâng cấp. Shot nằm trong JSON của storyboard và snapshot.

```mermaid
erDiagram
 PROJECTS ||--o{ PRODUCTION_PREFERENCES : config
 PROJECTS ||--o{ VIDEO_IMPORTS : sources
 STORYBOARD_VERSIONS ||--o{ GENERATION_BATCHES : snapshot_source
 GENERATION_BATCHES ||--o{ GENERATION_JOBS : schedules
 SCENE_VERSIONS ||--o{ GENERATION_JOBS : legacy_source
 GENERATION_JOBS ||--o{ GENERATION_ATTEMPTS : records
 GENERATION_JOBS ||--o| USAGE_LOGS : costs
 GENERATION_JOBS ||--o| VIDEO_VERSIONS : publishes
 STORYBOARD_VERSIONS ||--o{ VIDEO_VERSIONS : owns
```

Job cũ có scene/version, job production có batch/shot. Unique batch/shot và project/token. Truy vấn lease là claim dưới BEGIN IMMEDIATE. Unique take chính theo project/board/version/shot. Ảnh và video nằm trong kho, JSON ghi đường dẫn tương đối.

## Schema 6 • 006.sql

21 bảng. Bốn bảng mới và cột quality_state trên project_snapshots. Migration giữ nguyên các bảng và cột cũ. Tạo bản sao schema 5 cùng hash trước khi nâng cấp.

```mermaid
erDiagram
 PROJECTS ||--o{ QUALITY_RUNS : queues
 PROJECTS ||--o{ QUALITY_PRESETS : configures
 STORYBOARD_VERSIONS ||--o{ QUALITY_RUNS : scopes
 QUALITY_RUNS ||--o{ QUALITY_ITEMS : analyzes
 QUALITY_ITEMS ||--o{ QUALITY_ISSUES : detects
 VIDEO_VERSIONS ||--o{ QUALITY_ITEMS : identifies_in_JSON
```

quality_runs giữ snapshot preset, token và scope. quality_items giữ target, lease, report JSON, hash, điểm theo report và quyết định người duyệt. quality_issues lưu phát hiện, trạng thái, nhận xét, chủ đích và ảnh bằng chứng. Route restore ánh xạ ID và đường dẫn. BLOB video và ảnh không nằm trong SQLite.

## Schema 7 • 007.sql

25 bảng. Bốn bảng mới giữ Timeline, phiên bản, media cục bộ và job render. Snapshot thêm timeline_state. Migration không sửa dữ liệu cột cũ.

```mermaid
erDiagram
 PROJECTS ||--o{ TIMELINE_SEQUENCES : edits
 STORYBOARD_VERSIONS o|--o{ TIMELINE_SEQUENCES : seeds
 TIMELINE_SEQUENCES ||--o{ TIMELINE_VERSIONS : versions
 TIMELINE_VERSIONS ||--o{ TIMELINE_RENDERS : renders
 PROJECTS ||--o{ TIMELINE_MEDIA : imports
```

timeline_versions lưu JSON gzip, revision và tên. Media ID trong clip được đối chiếu với take, import video hoặc timeline_media trong cùng dự án. Timeline render có token unique/project, revision, lease, progress, attempts và thông tin tệp xác minh.



## Mở rộng tương thích Phase 09
Schema SQLite tiếp tục là 7. `timeline_versions.doc` lưu gzip JSON có tùy chọn `fpsRatio`, `master`, `subtitle`, `voiceCues`, track `language/mixer` và clip `mix/cue/cueStamp`. Bản cũ thiếu các trường dùng giá trị mặc định. Take chứa media ID, nguồn, dấu văn bản, trạng thái duyệt, khóa và khoảng trim. `timeline_media.doc` bổ sung checksum nguồn, đường dẫn tệp gốc và thông số WAV làm việc. `timeline_renders` giữ cùng state machine và bổ sung metadata tệp nhóm/độ lớn trong result. Tệp nhị phân nằm dưới thư mục dự án.




## Nền PostgreSQL Phase 09.1

SQLite tiếp tục schema 7. PostgreSQL ánh xạ toàn bộ 25 bảng, kiểm migration bằng checksum và thêm FK `projects.owner_user_id` nullable. Các tệp dự án và dữ liệu lịch sử giữ dạng tương thích. [Chi tiết PostgreSQL](../development/POSTGRESQL_SETUP.md) · [Cách chuyển dữ liệu](../development/DATABASE_MIGRATION.md)

## SQLite 8 và PostgreSQL migration 004

```mermaid
erDiagram
 projects ||--o{ pipeline_runs : owns
 pipeline_runs ||--o{ pipeline_stages : schedules
 pipeline_runs ||--o{ pipeline_events : records
 pipeline_runs {
  text id PK
  text project FK
  text token UK
  integer revision
  text state
 }
 pipeline_stages {
  text id PK
  text run_id FK
  text stage
  text lease
  text expires
  text doc
 }
 pipeline_events {
  text id PK
  text run_id FK
  text stage
  text created
 }
 pipeline_templates {
  text id PK
  text doc
  text updated
 }
```

Migration 008 SQLite bổ sung bốn bảng và giữ dữ liệu cũ. Migration PostgreSQL 004 có cùng schema nghiệp vụ. Công cụ nhập giữ khả năng đọc SQLite schema 7, cũng hỗ trợ bốn bảng mới với schema 8. Index hỗ trợ truy vấn run theo project, bộ lập lịch và lịch sử. Khóa duy nhất bảo vệ token và một dòng cho mỗi công đoạn trong lần sản xuất.

Phase 11.11 áp dụng SQLite 009 và PostgreSQL 005, giữ nguyên dữ liệu, thêm index cho lịch sử, trạng thái run và lease. Công cụ chuyển đổi đọc SQLite schema 7, 8 và 9. SQLite sao lưu trước khi nâng cấp kho cũ. [Số đo và EXPLAIN](../development/PERFORMANCE_OPTIMIZATION.md)

## SQLite v10 và PostgreSQL migration 006 · AI Provider

`ai_routing` lưu mặc định model theo scope/revision. `ai_budgets` lưu mức trần và giới hạn chạy. `ai_ledger` lưu mode, task, định danh tác vụ, model, dấu vân tay, snapshot giá, số tiền, trạng thái, mã job và trạng thái đối soát. Tiền ở đơn vị phần tỷ USD. Index hỗ trợ truy vấn theo dự án, công đoạn, trạng thái và tác vụ. PostgreSQL dùng cùng cấu trúc logic và kiểm checksum migration.

Transfer nhận SQLite schema 7–10, có 32 bảng ứng dụng ở phiên bản hiện hành. Kho chưa có các bảng mới được đọc tương thích. Migration thêm bảng và index, giữ nguyên bản đã duyệt. Sao lưu SQLite online trước khi nâng cấp. Với PostgreSQL, lưu dump trước khi áp dụng và phục hồi thử vào database mới. Không chạy lại bản app cũ trên kho dữ liệu đang ghi. [Sổ chi phí](BILLING_RECONCILIATION.md) · [Chuyển dữ liệu](../development/DATABASE_MIGRATION.md)
