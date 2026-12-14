# Render Free · Chuẩn bị Phase 09.3

`render.yaml` định nghĩa một Docker Web Service gói Free từ nhánh `main`, với auto-deploy tắt. Dockerfile có stage Demo cuối cùng và chỉ đóng gói các tài nguyên cần cho portfolio. [Blueprint YAML](https://render.com/docs/blueprint-spec)

| Thiết lập | Giá trị |
| --- | --- |
| Root Directory | Để trống để dùng thư mục gốc repository |
| Dockerfile Path | `./Dockerfile` |
| Docker Build Context Directory | `.` |
| Docker Command | Để trống để dùng `CMD` trong image |
| Health Check Path | `/ready` |
| Auto-Deploy | Off |

Blueprint và Dockerfile đặt `APP_MODE=demo`, `NODE_ENV=production` và `HOST=0.0.0.0`. Render cấp `PORT` và `RENDER_EXTERNAL_URL`; dịch vụ dùng URL đó làm origin mặc định trên Render. Có thể đặt `PUBLIC_ORIGIN` thành URL HTTPS của domain riêng nếu cần override. `PORTFOLIO_REPOSITORY_URL` điều khiển liên kết GitHub và đã có trong Blueprint. Demo chạy với dữ liệu mẫu và lưu bản nháp trong browser, nên phần env của service chỉ cần các biến liệt kê tại đây. [Biến môi trường Render](https://render.com/docs/environment-variables) · [Cổng Web Service](https://render.com/docs/web-services)

Khi được phép triển khai, xác minh Host/Origin, HTTP Range và giới hạn Mock qua proxy thật. Cold start và hiệu năng qua Internet thuộc Phase 09.4. Render Free có filesystem tạm thời và có thể ngủ sau 15 phút không có lưu lượng. [Render Free](https://render.com/docs/free)

## Dựng từ checkout sạch

```powershell
docker build --file Dockerfile --tag khung-hinh:demo .
docker run --rm -p 127.0.0.1:4287:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:4287 khung-hinh:demo
```

Trong terminal khác, kiểm tra `http://127.0.0.1:4287/ready` và mở trang gốc.

## Đo local với giới hạn Render Free

Chạy container trong một terminal. Cần Chrome và Playwright để đo phần giao diện.

```powershell
docker build --target demo -t khung-hinh:demo .
docker run --rm --name khung-hinh-demo-bench --cpus 0.1 --memory 512m -p 127.0.0.1:4288:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:4288 khung-hinh:demo
```

Trong terminal khác, đặt `PW` thành đường dẫn module Playwright đã cài rồi chạy

```powershell
$env:KH_PHASE092_BENCH_URL='http://127.0.0.1:4288'
New-Item -ItemType Directory -Force output/phase092 | Out-Null
node tests/benchmark092.mjs
docker stats --no-stream khung-hinh-demo-bench
```

Mỗi nhóm 1, 3, 5 hoặc 10 phiên Chrome thực hiện một lượt trên mỗi luồng. Báo cáo ghi số mẫu thành công và timeout riêng. P95 tính theo thứ hạng gần nhất, bằng giá trị lớn nhất ở các nhóm nhỏ này. Phát mẫu, Timeline, Range, Mock và đọc cấu hình được đo riêng. [Số liệu đã đo](../PROGRESS.md)
