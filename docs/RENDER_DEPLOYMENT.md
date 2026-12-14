# Render Free · Chuẩn bị Phase 09.3

`render.yaml` mô tả một Docker Web Service. Dockerfile chọn image Demo mặc định, dùng Node Alpine và danh sách tệp công khai tường minh. Đặt `APP_MODE=demo`, `NODE_ENV=production`, `HOST=0.0.0.0` và `PUBLIC_ORIGIN=https://<service>.onrender.com`. Để Render đưa `PORT` vào môi trường. Có thể đặt `PORTFOLIO_REPOSITORY_URL`. Dùng `/ready` để kiểm tra khởi động. Không cấu hình DATABASE_URL hay khóa AI cho Demo.

Phase 09.3 kiểm quyền repository và image, preview cấu hình rồi deploy một lần thử. Kiểm tra Host/Origin thật qua proxy và cách các phiên chia sẻ hạn mức Mock. Phase 09.4 xác minh link thật, cold start, cache, Range, mobile và tài nguyên với lượt truy cập ngoài máy. Render Free có 512 MB, 0,1 CPU và có thể ngủ khi rảnh, nên đo chạy local là bằng chứng cho cấu hình thử. [Render Web Services](https://render.com/docs/web-services) · [Render Free](https://render.com/docs/free)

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
