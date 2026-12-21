# Thiết lập môi trường Phase 09.1

Node.js từ 22.16 có `node:sqlite.backup`. SQLite cục bộ giữ launcher `Mo-ung-dung.cmd` và `node app.mjs`. Cài phụ thuộc bằng `npm ci` khi dùng PostgreSQL hoặc công cụ chuyển dữ liệu. Có thể sao chép [.env.example](../../.env.example) sang `.env` tại gốc. Biến hệ điều hành ưu tiên hơn giá trị trong tệp. Bộ test đặt `NODE_ENV=test` và bỏ đọc `.env` để dùng cấu hình fixture.

| Biến | Giá trị và phạm vi |
| --- | --- |
| `NODE_ENV` | `development`, `test` hoặc `production`. Mặc định development. |
| `PORT`, `HOST` | Launcher Phase 14 mặc định `127.0.0.1:4287`. Chạy trực tiếp `node app.mjs` vẫn mặc định `127.0.0.1:4286`, có thể dùng `::1`. `PORT` ưu tiên, `KH_PORT` được giữ tương thích. Production mặc định bind `0.0.0.0`. |
| `PUBLIC_ORIGIN` | Local lấy từ bind mặc định. Production bắt buộc URL HTTPS, một origin duy nhất, không path và không userinfo. |
| `DATABASE_DRIVER`, `DATABASE_URL` | `sqlite` hoặc `postgres`. Có URL thì mặc định PostgreSQL. Production bắt buộc PostgreSQL và `sslmode=verify-full`. |
| `DATABASE_POOL_SIZE`, `DATABASE_AUTO_MIGRATE` | Pool mặc định 4 ở local, 2 ở production. Auto migrate mặc định bật ở dev/test và tắt ở production. |
| `STORAGE_PROVIDER`, `KH_HOME` | Local dùng filesystem và thư mục dự án mặc định. Production chỉ kiểm tra cấu hình đích `b2` và để media routes đóng. |
| `B2_ENDPOINT`, `B2_REGION`, `B2_BUCKET`, `B2_KEY_ID`, `B2_APPLICATION_KEY` | Cấu hình đích được xác thực khi production khởi động. Để bí mật cung cấp qua môi trường dịch vụ. |
| `FFMPEG_PATH`, `FFPROBE_PATH` | Cấu hình riêng cho mỗi lệnh. Khi bỏ trống, Windows tìm trong tools/, thư mục gốc cũ rồi đến PATH. KH_FFPROBE vẫn dùng được cho cấu hình cũ. Docker dùng bản Linux. |
| `MEDIA_WORKERS_ENABLED`, `MAX_MEDIA_WORKERS`, `MAX_JSON_BYTES` | Production tắt worker và giới hạn payload JSON mặc định 1 MiB. Local giữ worker đang có và giới hạn JSON 16.000.000 byte. |
| `KH_TEXT_LIVE`, `KH_AI_MODE` | Live mặc định tắt và buộc tắt ở production. Test mock dùng `KH_AI_MODE=mock`. |
| `KHUNG_HINH_NO_BROWSER`, `KH_LOCAL_CATALOG_PORT` | Điều khiển mở trình duyệt Windows và cổng danh mục loopback tùy chọn. |

Không đưa `.env` thật, private key, SQLite, output, backup hoặc thư mục lưu trữ vào Git hay Docker build context. Công cụ migration dùng `MIGRATION_DATABASE_URL` riêng. Các lỗi khởi động công khai chỉ nêu tên cấu hình hoặc loại lỗi. Giao diện không nhận các giá trị bí mật.

`/health` kiểm tiến trình. `/ready` thực hiện truy vấn nhẹ và trả 503 nếu mất database. Thử production offline cần B2 fixture và PostgreSQL TLS có chứng chỉ tin cậy. Không dùng biến tắt xác minh TLS.

## Chọn APP_MODE từ Phase 09.2

`APP_MODE=local` là mặc định. `NODE_ENV` chọn môi trường chạy độc lập với mode. Để mở cả hai cùng lúc, giữ launcher Phase 14 ở cổng 4287 và chạy Demo với `APP_MODE=demo NODE_ENV=test PORT=4288`. Profile test bỏ qua `.env` gốc. Trong Demo, `DATABASE_DRIVER` trống hoặc `none`, `STORAGE_PROVIDER` trống hoặc `public`, `DATABASE_URL` rỗng, Live và workers tắt.

Production Demo dùng origin HTTPS. Trên Render, app lấy `RENDER_EXTERNAL_URL` khi chưa đặt `PUBLIC_ORIGIN`. Có thể dùng HTTP loopback trong container chạy thử. `PORTFOLIO_REPOSITORY_URL` là URL HTTPS GitHub tùy chọn. Hướng dẫn production với PostgreSQL/B2 ở phần trên áp dụng cho profile Local readiness Phase 09.1. [Feature flags](FEATURE_FLAGS.md).
