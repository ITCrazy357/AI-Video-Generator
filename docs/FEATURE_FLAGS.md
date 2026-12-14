# Feature flags theo mode

`backend/config.mjs` chọn mode một lần khi khởi động. `app.mjs` dùng flags để nạp đúng router và vòng đời database. Request, query, JSON và browser storage không thay đổi được flags.

| Cấu hình | Router | DB / Media | Workers |
| --- | --- | --- | --- |
| `local`, development/test | Local đầy đủ | SQLite hoặc PostgreSQL + filesystem | Theo cấu hình |
| `local`, production | Health/readiness Phase 09.1 | PostgreSQL TLS, kiểm cấu hình đích B2 | Tắt |
| `demo`, development/test/production | Danh sách công khai Demo | Không có DB, media gói kèm chỉ đọc | Tắt |

`NODE_ENV` độc lập với `APP_MODE`. Nó điều chỉnh bind, kiểm origin và việc nạp `.env`. Demo production yêu cầu origin HTTPS, ngoại lệ HTTP loopback dùng để kiểm thử container. Với `RENDER=true`, Demo production dùng `RENDER_EXTERNAL_URL` khi chưa có `PUBLIC_ORIGIN`. Demo từ chối DATABASE_URL, driver ngoài none, storage ngoài public, Live và worker. GitHub URL tùy chọn và được kiểm host.
