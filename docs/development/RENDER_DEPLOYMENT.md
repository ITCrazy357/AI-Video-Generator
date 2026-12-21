# Render Free · Portfolio Demo

GitHub và Render có thể chạy hai commit khác nhau. So sánh commit trong /health với nhánh main sau mỗi lần triển khai. Kiểm thử dùng sổ riêng và khóa giả.

[Website](https://khung-hinh-portfolio.onrender.com/) · [Readiness](https://khung-hinh-portfolio.onrender.com/ready) · [Health](https://khung-hinh-portfolio.onrender.com/health)

## Kiểm tra sau mỗi lần phát hành

1. Mở dịch vụ `khung-hinh-portfolio` trong Render Dashboard, đối chiếu commit trong Events. Khi Blueprint chưa áp dụng thay đổi, đồng bộ Blueprint trước. Dùng **Manual Deploy → Deploy latest commit** nếu dịch vụ vẫn chạy commit cũ sau khi cấu hình đã đồng bộ. [Hướng dẫn Render](https://render.com/docs/deploys)
2. Kiểm tra `/ready` trả `appMode: portfolio` và `/health` trả đúng commit cùng phiên bản. Mở `/` hoặc `/portfolio`, kiểm tra lưới sáu dự án và mở ảnh mẫu ở bước Clip. Từ Ctrl+K, mở `/showcase` để vào Demo. Cài đặt chỉ cấp quyền xem hạn mức. Demo tại `/demo-workspace/` giữ riêng dự án mẫu và chỉ dùng Mock. Bộ offline tương ứng là `node tests/portfolio.mjs`.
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

Blueprint và Dockerfile đặt `APP_MODE=portfolio`, `NODE_ENV=production` và `HOST=0.0.0.0`. Render cấp `PORT` và `RENDER_EXTERNAL_URL`. Có thể đặt `PUBLIC_ORIGIN` thành URL HTTPS của domain riêng. Giữ `DATABASE_URL` trống và `KH_TEXT_LIVE=0`. [Biến môi trường Render](https://render.com/docs/environment-variables) · [Cổng Web Service](https://render.com/docs/web-services)

### OpenAI cho khách

1. Kiểm tra vùng và suất PostgreSQL miễn phí trước khi đồng bộ [Blueprint](../../render.yaml). Blueprint yêu cầu `khung-hinh-trial-ledger` gói free, chặn IP bên ngoài và liên kết `KH_PORTFOLIO_DATABASE_URL` bằng mạng riêng. Với Web Service quản lý thủ công, đặt **Internal Database URL** của PostgreSQL riêng cùng vùng vào biến này trong **Environment**. Hết suất miễn phí thì giữ xưởng ở chế độ thủ công. Không tái sử dụng kho dự án. Render Free có thời hạn 30 ngày cho PostgreSQL. Khi hết hạn, giữ chức năng trả phí tắt nếu chưa khôi phục đầy đủ sổ.
2. Chủ ứng dụng đặt khóa dự án OpenAI dành riêng cho bản dùng thử vào `KH_PORTFOLIO_OPENAI_KEY` tại đây rồi triển khai. Không đưa giá trị vào Git, Blueprint, ảnh hoặc chat. Không dùng khóa Kling. Bỏ biến khóa và triển khai lại để tắt. Thiếu một biến thì chỉ mở thao tác thủ công và Demo.
3. Mở Cài đặt để kiểm tra [hạn mức](../architecture/BUDGET_CONTROL.md) mà không gọi OpenAI. Xác nhận dự toán mới gửi yêu cầu có phí. Kiểm thử ngoại tuyến bằng `node tests/portfolio-credit.mjs` với NODE_ENV=test, KH_TEXT_LIVE=0, TEMP riêng và KH_TEST_DATABASE_URL trỏ đến PostgreSQL loopback mới tên kh_trial_test. Bộ thử dùng khóa giả, chặn gọi nhà cung cấp và dùng hết sổ thử.

Từ 14.1.1, mở /health ngoài phiên khách để xem trialStatus. NOT_CONFIGURED là thiếu cả hai biến. KEY_MISSING và KEY_FORMAT liên quan đến KH_PORTFOLIO_OPENAI_KEY. LEDGER_MISSING và LEDGER_FORMAT liên quan đến KH_PORTFOLIO_DATABASE_URL. Chỉ đặt giá trị trong Environment của đúng Web Service, không gửi giá trị qua chat. Khi phải thay biến, chọn Save and deploy để áp dụng cho bản đang chạy. Nếu cần đồng bộ mã mới, dùng Manual Deploy sau khi kiểm tra đúng commit.

CONFIGURED chỉ xác nhận định dạng. Mở Cài đặt trong một phiên mới để đọc sổ PostgreSQL. Nếu sổ không truy cập được, kiểm tra trạng thái PostgreSQL hiện có. Không nối sang sổ trống hay nâng trần. Khi chưa có số dư, nút Cập nhật hạn mức chỉ kiểm tra lại và không cấp thêm tiền. Chỉ yêu cầu đã duyệt mới gửi OpenAI.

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
