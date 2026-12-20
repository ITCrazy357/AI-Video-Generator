# Render Free · Portfolio Demo

[Website](https://khung-hinh-portfolio.onrender.com/) · [Readiness](https://khung-hinh-portfolio.onrender.com/ready) · [Health](https://khung-hinh-portfolio.onrender.com/health)

## Kiểm tra sau mỗi lần phát hành

1. Mở dịch vụ `khung-hinh-portfolio` trong Render Dashboard, đối chiếu commit trong Events. Khi Blueprint chưa áp dụng thay đổi, đồng bộ Blueprint trước. Dùng **Manual Deploy → Deploy latest commit** nếu dịch vụ vẫn chạy commit cũ sau khi cấu hình đã đồng bộ. [Hướng dẫn Render](https://render.com/docs/deploys)
2. Kiểm tra `/ready` trả `appMode: portfolio`. Từ `/portfolio`, mở cả hai lựa chọn trong hai tab của cùng một trình duyệt riêng tư. Xưởng chỉnh sửa bắt đầu với dự án trống và báo cần API key khi tạo ý tưởng hoặc kịch bản. Demo đầy đủ tại `/demo-workspace/` dùng cùng giao diện, cho phép tạo ý tưởng Mock và giữ riêng dự án. Bộ offline tương ứng là `node tests/portfolio.mjs`.
   Khi đã kín ba phiên, trang chọn xưởng vẫn trả HTML với một nút **Mở bản Demo**. Nút này vào phiên Demo hiện có hoặc chuyển khách mới sang `/preview`. Yêu cầu mở thêm xưởng chỉnh sửa trả 503 và vẫn có nút Demo.
3. Khi chạy bản Demo rút gọn, dùng `node tests/phase094.mjs` để kiểm tra live. Thêm `--match` để đối chiếu HTML và JavaScript với checkout tương ứng.

Thời gian từng request trong bảng kết quả gồm cả mạng. Để đo lần mở sau khi nghỉ, ngừng truy cập ít nhất 15 phút, tắt các tab đang chạy rồi đo lần đầu và lần tiếp theo. Chỉ kết luận dịch vụ đã ngủ nếu có bằng chứng từ Render. Không dùng kiểm tra định kỳ để giữ dịch vụ thức.

## Cấu hình Blueprint

`render.yaml` định nghĩa một Docker Web Service gói Free từ nhánh `main`, với auto-deploy tắt. Stage `full-portfolio` mặc định dùng lại các trang Local và FFmpeg. Stage `demo` vẫn có thể chọn riêng để chạy bản Demo rút gọn. [Blueprint YAML](https://render.com/docs/blueprint-spec)

| Thiết lập | Giá trị |
| --- | --- |
| Root Directory | Để trống để dùng thư mục gốc repository |
| Dockerfile Path | `./Dockerfile` |
| Docker Build Context Directory | `.` |
| Docker Command | Để trống để dùng `CMD` trong image |
| Health Check Path | `/ready` |
| Auto-Deploy | Off |

Blueprint và Dockerfile đặt `APP_MODE=portfolio`, `NODE_ENV=production` và `HOST=0.0.0.0`. Render cấp `PORT` và `RENDER_EXTERNAL_URL`; dịch vụ dùng URL đó làm origin mặc định. Có thể đặt `PUBLIC_ORIGIN` thành URL HTTPS của domain riêng. Giữ `DATABASE_URL` và toàn bộ khóa AI trống. [Biến môi trường Render](https://render.com/docs/environment-variables) · [Cổng Web Service](https://render.com/docs/web-services)

Mỗi lựa chọn có cookie HttpOnly riêng theo đường dẫn, SQLite và kho media theo phiên. Phiên ngừng hoạt động 15 phút sẽ hết hạn. Dữ liệu tạm mất khi dịch vụ khởi động lại. Tải JSON để giữ bản nháp. Hai lựa chọn dùng chung giới hạn ba phiên đồng thời, một worker media mỗi phiên và 12 MiB mỗi tệp tải lên. Yêu cầu ghi bị từ chối khi kho tạm vượt 96 MiB. Export Timeline giới hạn 60 giây, 1.440 frame và 720p. Bản Linux hỗ trợ nhập hoặc thu âm trong trình duyệt, tùy quyền mic. Windows Speech chạy trên Local Windows.

Render Free có filesystem tạm thời và có thể ngủ sau 15 phút không có lưu lượng. [Render Free](https://render.com/docs/free)

## Dựng từ checkout sạch

```powershell
docker build --file Dockerfile --tag khung-hinh:portfolio .
docker run --rm -p 127.0.0.1:4287:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:4287 khung-hinh:portfolio
```

Trong terminal khác, kiểm tra `http://127.0.0.1:4287/ready` trả `appMode: portfolio`, sau đó mở trang gốc để vào trình dựng.

## Đo bản Demo rút gọn với giới hạn Render Free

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

Mỗi nhóm 1, 3, 5 hoặc 10 phiên Chrome thực hiện một lượt trên mỗi luồng. Báo cáo ghi số mẫu thành công và timeout riêng. P95 tính theo thứ hạng gần nhất, bằng giá trị lớn nhất ở các nhóm nhỏ này. Phát mẫu, Timeline, Range, Mock và đọc cấu hình được đo riêng. [Số liệu đã đo](../archive/PROGRESS_01_13_4.md)
