# Chuyển dữ liệu SQLite sang PostgreSQL

Dùng Node.js 22 và `npm ci`. Công cụ dùng SQLite schema 7. Giữ SQLite gốc và media gốc để đối chiếu. Chuẩn bị database PostgreSQL trống, giới hạn quyền kết nối và dùng `MIGRATION_DATABASE_URL` độc lập với runtime. Với host ngoài loopback, đặt `sslmode=verify-full`.

## 1. Dry run

```powershell
node scripts/migrate-database.mjs --dry-run --source data/khung.sqlite
```

Mở SQLite chỉ đọc và kiểm `integrity_check`, `foreign_key_check`, schema, danh mục bảng và cột. Tính số hàng và SHA-256 trên dữ liệu chuẩn hóa, giữ thứ tự hàng, giá trị NULL và BYTEA. Không kết nối hoặc ghi PostgreSQL.

## 2. Chuẩn bị hoặc áp dụng

```powershell
node scripts/migrate-database.mjs --schema-only
node scripts/migrate-database.mjs --apply --source data/khung.sqlite --backup "output/sqlite-before-migration.sqlite"
```

Dùng đường dẫn backup mới. SQLite Online Backup tạo snapshot nhất quán gồm phần WAL đã commit. PostgreSQL nhập theo thứ tự FK. Các batch nhỏ tránh đọc cả nguồn vào RAM. Dùng revision, UUID, số attempt và row order cũ. Sau khi chèn, đọc lại 25 bảng, so số hàng và checksum từng bảng, kiểm FK và chủ sở hữu rỗng, rồi mới commit. Khai báo sequence dùng restart trong transaction. Việc tạo schema có transaction riêng, nên lỗi nhập giữ schema đã tạo và rollback dữ liệu.

Lần chạy lại với cùng dữ liệu trả `verified-existing` nếu checksum đích còn khớp. Nếu đích đã có dữ liệu khác, công cụ từ chối ghi, kể cả khi có một lô migration cũ. Duy trì bản backup kể cả khi nhập thất bại. Muốn đổi nguồn sau khi chuyển, dùng database đích riêng và chuyển kết nối sau kiểm tra. Công cụ không nhận tham số xóa hoặc ép ghi đè.

## 3. Kiểm tra media và rollback

Migration này chuyển dữ liệu quan hệ và metadata. Cần sao lưu hoặc copy riêng các cây media với đúng khóa tương đối để mở lại dự án. Bản thử PostgreSQL đọc media cục bộ. Kế hoạch B2 yêu cầu phân loại các đường dẫn dự án, bản xuất, bằng chứng và các gói backup, rồi đối chiếu SHA-256 đối tượng. Không khởi động worker trên bản sao có đường dẫn chưa xác minh.

Rollback trước cutover giữ dây nối SQLite cũ. Sau cutover có ghi mới, khóa ghi, sao lưu PostgreSQL và đối chiếu thay đổi trước khi quay lại. Không ép tiếp tục khi row count, SHA hoặc FK khác. [Khôi phục](../user-guide/BACKUP_RECOVERY.md)
