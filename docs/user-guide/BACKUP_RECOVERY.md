# Sao lưu và phục hồi

## Các lớp bảo vệ

1. Mở ứng dụng bằng đúng trình duyệt và địa chỉ Phase 01. Giao diện đọc khung-1 rồi gửi tới /migrate. Máy chủ sao lưu chuỗi gốc vào data/legacy/SHA256.json, xác minh hash, kiểm tra toàn bộ lô, nhập và đọc đối chiếu từng dự án trước COMMIT. Nếu lỗi sẽ rollback phần SQL. Không xóa khóa cũ. Dữ liệu nghi chứa khóa bị từ chối trước khi ghi. Dữ liệu JSON hỏng có thể sửa trên bản sao, giữ nguyên bản ban đầu. Dùng Mở JSON cho từng dự án đơn.
2. Khi sửa, chờ Đã lưu trước khi đóng. Nếu gặp xung đột hãy chọn Giữ thành bản sao, so sánh rồi hợp nhất thủ công. Tải lại bản đã lưu sẽ bỏ nháp của tab sau xác nhận.
3. Mục Lịch sử phiên bản và tác vụ cho phép xem rồi chọn phiên bản. Video cũ được giữ. Với job RUNNING, chọn Kiểm tra tác vụ. UNKNOWN cần xác nhận với nhà cung cấp trước khi nhập mã hoặc xác nhận chưa gửi. Giữ nguyên nhà cung cấp và mã gốc. Không gửi lại yêu cầu khi chưa rõ kết quả.
4. Trong Sao lưu và khôi phục, Chụp trạng thái chỉ ghi mốc revision, cần database và tệp gốc. Sao lưu cả video ghi manifest.json, manifest.sha256 và các MP4 của mọi phiên bản vào storage/PROJECT/backups/SNAPSHOT. Kiểm tra đối chiếu hash trước khi phục hồi bản đầy đủ. Với snapshot nhẹ chỉ kiểm tra sự hiện diện tệp. Phục hồi luôn tạo dự án và ID mới, sao chép media, phát lại lịch sử. Job và attempt gốc được đóng gói để đối chiếu, không tạo lại hàng đợi hoặc tính lại chi phí trong bản mới.
5. Sao lưu SQLite dùng backup của node:sqlite rồi kiểm tra integrity_check và foreign_key_check, ghi data/backups/UUID.sqlite và .sha256. Bản này chứa trạng thái công việc của toàn bộ thư viện. Sao lưu riêng demo/, output/ và storage/ để có đủ media. Không chép riêng khung.sqlite đang mở vì WAL có thể còn thay đổi chưa hợp nhất.

Giữ bản sao và checksum ở thiết bị khác. Bản sao trong cùng ổ đĩa không chống mất ổ. SHA-256 giúp phát hiện hỏng dữ liệu, không chứng minh nguồn gốc. Chỉ phục hồi bản tin cậy. Dữ liệu cục bộ chưa mã hóa.

## Mất database

Dừng ứng dụng. Giữ nguyên thư mục cũ. Tạo thư mục phục hồi trống, đặt KH_HOME trỏ tới đó và chép demo/, output/, storage/ từ bản sao theo đúng cấu trúc. Lệnh mẫu dưới đây chạy từ thư mục mã nguồn, trong cùng cửa sổ PowerShell. Thay đường dẫn tệp sao lưu bằng đường dẫn thật.

~~~powershell
$node = "$env:LOCALAPPDATA\Author Software\nvm\installs\v22.23.2\node.exe"
$env:KH_HOME = 'F:\AI\KhungHinh-Recovered'
$source = 'F:\BanSao\UUID.sqlite'
if ((Get-FileHash -LiteralPath $source -Algorithm SHA256).Hash -ne (Get-Content -Raw "$source.sha256").Trim()) { throw 'Sai SHA-256' }
$dir = Join-Path $env:KH_HOME 'data'
if (Test-Path $dir) { throw 'Hãy dùng thư mục dữ liệu trống' }
New-Item -ItemType Directory -Path $dir | Out-Null
Copy-Item -LiteralPath $source -Destination (Join-Path $dir 'khung.sqlite')
& $node app.mjs
~~~

Nếu chỉ còn bản sao một dự án, dùng thư mục phục hồi trống khác và chép nguyên storage/PROJECT/backups/SNAPSHOT vào đúng vị trí dưới KH_HOME. Khi ứng dụng đã dừng, chạy lệnh sau với UUID và SHA-256 manifest đã giữ riêng. Công cụ tạo SQLite nếu thiếu. Không cần database cũ.

~~~powershell
& $node backend/restore-offline.mjs PROJECT SNAPSHOT SHA256
& $node app.mjs
~~~

Kiểm tra danh sách, video và lịch sử trước khi tiếp tục. Khi dùng KH_HOME khác, luôn khởi động với cùng biến môi trường. Nếu thấy cảnh báo thiếu media, kiểm tra đường dẫn trong /get, khôi phục từ backup hoặc dùng bản sao đầy đủ. Không tự động dựng lại.

## Dữ liệu biên kịch Phase 03

Việc nâng schema 1 lên 2 tạo pre-v1-UUID.sqlite kèm checksum trước transaction. Giữ bản đó riêng nếu cần mở lại bằng mã Phase 02. Sao lưu đầy đủ hiện chứa cả scripts.doc.studio và textUsage. Khi phục hồi, các lượt văn bản có ID mới và ghi copiedFrom, lượt dở chuyển UNKNOWN. Các gói cũ thiếu textUsage vẫn đọc được. Snapshot nhẹ lấy lại lịch sử văn bản tới mốc chụp từ database hiện tại. Không phát lại yêu cầu mô hình trong quá trình phục hồi.

Xuất kịch bản JSON từ xưởng dùng để đọc và trao đổi. Muốn giữ toàn bộ phiên bản, ý tưởng và nhật ký cần sao lưu dự án. Không dùng Mở JSON của trang dựng để khôi phục tệp xuất từ xưởng.

## Phase 03.1 • AI văn bản

Backup không chứa khóa và cookie phiên. Sau khi khôi phục sang ID mới hoặc khởi động lại, kiểm tra kết nối rồi xác nhận lại nếu muốn chạy Live. Nếu có lượt UNKNOWN, đối soát Activity trước khi thử tiếp. Không tự gửi lại.

## Phase 04

Chụp trạng thái ghi thêm library_seq. Sao lưu cả video cũng ghi lịch sử thư viện, toàn bộ ảnh hiện tại và cũ dưới tên ref-N cùng metadata và SHA-256 trong manifest. Phục hồi kiểm tra trước khi ghi. Snapshot nhẹ vẫn cần ảnh gốc. Bản cũ không có library được đọc như thư viện trống. Backup SQLite riêng không chứa file ảnh. Nhân bản dự án có thư viện phát lại lịch sử kịch bản để giữ số bản nguồn và sao chép tệp vào thư mục độc lập. ID hồ sơ và ảnh định danh theo cặp dự án và UUID.

## Phase 05

Ghi lại board_seq cùng snapshot. Bản đầy đủ và nhân bản chứa lịch sử storyboard nén tới mốc này, các bản kịch bản, thư viện và ảnh. Phục hồi sang ID dự án mới, giữ ID bảng và các liên kết nội bộ theo dự án. Snapshot nhẹ vẫn cần tệp ảnh nguồn. JSON storyboard và manifest không thay thế backup. Lưu riêng video xuất.

## Phase 06

Full backup và nhân bản giữ video nhập, file take, khung tách, thumbnail, proxy nếu có, ZIP, Rough Cut và metadata SQLite. Dữ liệu media kiểm tra SHA-256. Bản copy đổi ID job, batch, take, import, đường dẫn dự án và tham chiếu. Batch phục hồi ở ARCHIVED, job đang chờ hoặc chạy được đóng để tránh thực thi lại. Snapshot nhẹ kiểu cũ chỉ giữ phạm vi tới Phase 05. SQLite backup giữ metadata và cần bản sao kho media để phục hồi đầy đủ.

## Phase 07

Full backup, nhân bản và snapshot có QC giữ cấu hình, báo cáo, nhận xét và ảnh đã giữ. Snapshot nhẹ lưu metadata và tham chiếu hash của media cũ nên cần file nguồn. Full backup chép kèm file. Cache frame chưa giữ và ZIP xuất tạm không vào backup. Khi phục hồi, ID lượt, item, issue, take, import và đường dẫn đổi theo dự án mới. Lượt đang chạy trong bản sao được đóng, khác với restart trên cùng database, nơi job có lease quá hạn được phục hồi.

## Phase 07.1 và 08

Trước tái cấu trúc có snapshot DB riêng và hai archive source/media kèm SHA-256 trong data/backups/pre-phase07.1-2026-12-14-9f4f8be5. Xem [đối chiếu và phục hồi](../archive/REFACTOR_071.md).

Full Backup giữ timeline media, phiên bản, liên kết take và render đã hoàn thành. Snapshot nhẹ giữ metadata và tham chiếu hash nguồn. Khôi phục/nhân bản chuyển ID clip nguồn theo dự án mới. Các job chưa hoàn tất trong bản sao chuyển CANCELLED. Restart trên cùng DB sẽ phục hồi sau khi lease hết.



## Phase 09
Full Backup bao gồm bản làm việc WAV, file nhập gốc, revision/take và từng WAV nhóm đã xuất. Khôi phục ánh xạ lại thư viện, clip và take, giữ checksum. Manifest JSON chỉ đủ để kiểm tra và tái dựng từ cùng thư viện và revision.




## Phase 09.1
Dùng SQLite Online Backup cùng kiểm toàn vẹn để tạo nguồn SQLite chuyển dữ liệu. Với PostgreSQL dùng gói backup dự án nếu cần mang theo media cục bộ hoặc `pg_dump/pg_restore` cho toàn bộ DB. Tách snapshot dữ liệu khỏi kho media và đối chiếu hash cả hai. [Quy trình chuyển và quay lại](../development/DATABASE_MIGRATION.md)

## Sao lưu Phase 11

Bản sao toàn kho dùng SQLite Backup API và manifest SHA-256 cho dữ liệu, media, demo. Công cụ khôi phục tạo KH_HOME mới với nguyên run ID, checkpoint, revision và tham chiếu media. Tạm dừng lần chạy rồi dừng server trong lúc sao lưu. Xem lệnh và các bước xác minh tại [khôi phục pipeline](../architecture/PIPELINE_RECOVERY.md).
