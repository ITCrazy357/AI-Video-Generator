# Khung Hình · AI Video Generator

Khung Hình là xưởng sản xuất video cá nhân giúp bạn đi từ ý tưởng, kịch bản và storyboard đến bản dựng có âm thanh, phụ đề và video MP4. Dự án cũng có bản trình diễn công khai để trải nghiệm quy trình bằng dữ liệu mẫu và AI mô phỏng.

**[Mở Khung Hình trên Render](https://khung-hinh-portfolio.onrender.com/portfolio)** · [Demo rút gọn](https://khung-hinh-portfolio.onrender.com/preview) · [Chạy trên máy](#chạy-trên-máy) · [Kiến trúc](#kiến-trúc)

## Trải nghiệm trực tuyến

1. Chọn **Mở bản Demo** để vào xưởng với dự án mẫu và các chức năng Mock.
2. Bấm **Hướng dẫn tạo video** để xem 9 bước. Mỗi bước làm nổi bật khu vực đang được giải thích. Dùng **Tiếp theo**, **Quay lại** hoặc **Esc**.
3. Thử tạo ý tưởng, chỉnh prompt, chọn clip mẫu và xem Timeline. Chọn **Mở xưởng chỉnh sửa** nếu muốn bắt đầu từ dự án trống và tự soạn.

| Nơi sử dụng | Dữ liệu và thao tác chính |
| --- | --- |
| **Local trên máy cá nhân** | Dự án và media lưu trên máy. Dùng các công cụ biên tập, FFmpeg, sao lưu và xuất MP4 nâng cao. |
| **Xưởng chỉnh sửa trên Render** | Bắt đầu từ dự án trống. Có thể tự soạn, nhập media và dựng video. Thao tác AI hiện thông báo cần API key. Bản công khai chưa nhận khóa hoặc kết nối model thật. |
| **Demo đầy đủ trên Render** | Dùng các trang biên tập Portfolio với dự án mẫu và Mock. Có hướng dẫn, hàng đợi, Timeline và xuất MP4 trong giới hạn của phiên. |
| **Demo rút gọn** | Dùng clip mẫu và bản nháp lưu trong trình duyệt. Có hướng dẫn và tải JSON/SRT. Nút **Mở bản Demo** tự chuyển đến đây nếu hết chỗ mở phiên đầy đủ. |

Hai xưởng trên Render dùng phiên tạm riêng. Bản nháp có thể mất khi phiên hết hạn hoặc dịch vụ khởi động lại. Lần mở đầu có thể chậm khi dịch vụ đang ngủ. [Hướng dẫn Portfolio](docs/PORTFOLIO_GUIDE.md) · [Giới hạn bản công khai](docs/RENDER_DEPLOYMENT.md)

## Tạo video trên Windows

Mở **Mo-ung-dung.cmd**, chọn **Tạo video**. Muốn làm tiếp, chọn **Dự án → Tiếp tục**. Có thể hoàn thành cả hai cách xuất bằng tư liệu của bạn mà không cần kết nối AI.

1. **Kịch bản** — Dán văn bản hoặc mở TXT. Mỗi dòng thành một cảnh. Chọn **Dùng nguyên văn**, sửa vai và lời rồi duyệt. Tải lời đọc sạch để lồng tiếng bên ngoài. Có thể bắt đầu từ ý tưởng qua OpenAI sau khi thiết lập kết nối.
2. **Hình ảnh** — Chọn ảnh trong dự án, tải ảnh mới hoặc duyệt dự toán OpenAI Images. Chọn **Dùng ảnh này**. Có clip sẵn thì chuyển thẳng sang bước 3.
3. **Clip** — Nhập video, dựng ảnh tĩnh bằng FFmpeg hoặc xem dự toán Google Veo. Kiểm tra số giây sử dụng, duyệt và tải clip sạch. Mặc định tắt tiếng gốc.
4. **Lồng tiếng và xuất** — Với **FFmpeg**, thêm giọng đọc, xác nhận thứ tự, khớp thời lượng hoặc chọn **Xuất không lời**. Có thể nhập nhạc, SRT/VTT và ghi phụ đề vào hình. Chọn **Dựng và xem MP4**. Với **CapCut**, tải tư liệu ngay cả khi còn thiếu cảnh. Giải nén các phần vào cùng thư mục và nhập clip theo CSV. Có thể quay lại xuất MP4 từ cùng dự án.

[Hướng dẫn thao tác](docs/USER_FLOWS.md) · [Kết nối và giới hạn chi phí](docs/AI_CONNECTION_MANAGEMENT.md) · [Phạm vi kiểm chứng](docs/PHASE13_4_TESTING.md)

**Ví dụ đầu ra** — Storyboard của dự án mẫu *Chuyến tàu cuối* và bản ghép thô 12 giây. [Mở storyboard PNG](examples/phase05/Storyboard.png) · [Xem bản ghép thô MP4](examples/phase06/Rough-Cut-12s.mp4)

<img src="examples/phase05/Storyboard.png" alt="Storyboard Chuyến tàu cuối với bốn shot, timecode, cỡ cảnh và ghi chú góc máy" width="760">

## Chạy trên máy

Cần **Node.js 22.16 trở lên**, **FFmpeg** và **FFprobe**. Đặt các công cụ media trên PATH hoặc cấu hình `FFMPEG_PATH` và `FFPROBE_PATH`. SQLite mặc định dùng `node:sqlite` đi cùng Node.js. [Cài Node.js](https://nodejs.org/) · [Tải FFmpeg](https://ffmpeg.org/download.html) · [Cấu hình môi trường](docs/ENVIRONMENT_SETUP.md)

```bash
git clone https://github.com/ITCrazy357/AI-Video-Generator.git
cd AI-Video-Generator
node app.mjs
```

Trên Windows cũng có thể mở `Mo-ung-dung.cmd`. Sau khi khởi động, mở [xưởng cục bộ](http://127.0.0.1:4286/) hoặc kiểm tra [health](http://127.0.0.1:4286/health).

Launcher Windows kiểm tra cổng trước khi mở SQLite. **Cài đặt** quản lý riêng quyền kịch bản, ảnh và video. Cloud và Live tắt khi khởi động. Chỉ lưu khóa OpenAI trong RAM hoặc chủ động chọn Windows DPAPI. Veo dùng Google Cloud ADC trên máy chủ. Quyền tài khoản, đơn vị tính phí Veo và kết quả thật chưa được kiểm chứng trong đợt này.

| Cấu hình | Mặc định và cách dùng |
| --- | --- |
| Địa chỉ | `HOST=127.0.0.1` và `PORT=4286`. |
| Kho dữ liệu | `DATABASE_DRIVER=sqlite` và `STORAGE_PROVIDER=local`. `KH_HOME` có thể trỏ đến thư mục dữ liệu riêng. |
| Chế độ AI | `KH_TEXT_LIVE=0`. Mock chỉ có trong kiểm thử và Demo. |
| PostgreSQL cục bộ | Chạy `npm ci`, đặt `DATABASE_DRIVER=postgres` và `DATABASE_URL` theo tài liệu. Có công cụ chuyển dữ liệu SQLite với dry run và đối chiếu sau khi nhập. |

Có thể dùng [`.env.example`](.env.example) làm mẫu cho `.env` cục bộ. SQLite và tệp media nằm trong `data/` và `storage/` dưới `KH_HOME`. Chọn **Sao lưu** trong menu dự án để lưu bản sao kèm tư liệu trên máy. [Local Mode](docs/LOCAL_MODE.md) · [PostgreSQL](docs/POSTGRESQL_SETUP.md) · [Di chuyển dữ liệu](docs/DATABASE_MIGRATION.md) · [Sao lưu và khôi phục](docs/BACKUP_RECOVERY.md)

## Chạy Portfolio bằng Docker

```bash
docker build --target full-portfolio -t khung-hinh:portfolio .
docker run --rm -p 127.0.0.1:4287:10000 -e PUBLIC_ORIGIN=http://127.0.0.1:4287 khung-hinh:portfolio
```

Mở [trang chọn xưởng](http://127.0.0.1:4287/portfolio) hoặc [readiness](http://127.0.0.1:4287/ready). Để thử riêng Demo rút gọn, thay target và tag bằng `demo` và `khung-hinh:demo`.

[Blueprint `render.yaml`](render.yaml) cấu hình Docker Web Service trên nhánh `main`, dùng `./Dockerfile`, build context `.` và health check `/ready`. Bản Portfolio chạy với `APP_MODE=portfolio`, dùng origin do Render cấp và tắt auto-deploy. [Hướng dẫn triển khai và kiểm tra sau phát hành](docs/RENDER_DEPLOYMENT.md)

## Kiến trúc

```mermaid
flowchart LR
    L["Xưởng Local"] --> A["Node.js HTTP · API và nghiệp vụ"]
    P["Portfolio · Gateway phiên khách"] --> A
    A --> D[("SQLite theo kho hoặc theo phiên")]
    A --> G[("PostgreSQL tùy chọn cho Local")]
    A --> J["Hàng đợi sản xuất, kiểm tra và xuất"]
    J --> F["FFmpeg / FFprobe"]
    F --> S["Media gốc, take và tệp xuất"]
    J -->|"SSE và polling"| U["Giao diện xưởng"]
    V["Demo rút gọn"] --> M["Mock văn bản và media mẫu"]
    V --> B["Bản nháp trong trình duyệt"]
```

- **Giao diện** dùng HTML, CSS và JavaScript thuần. Module dùng chung xử lý quy tắc shot, mốc frame, Timeline và phụ đề.
- **Phiên bản dữ liệu** giữ bản duyệt và nguồn media khi chỉnh sửa. Revision giúp phát hiện xung đột khi hai tab cùng lưu.
- **Hàng đợi** gắn job với revision và token chống gửi trùng. Lease cho phép tiếp tục xử lý sau khi worker bị gián đoạn. FFprobe và quá trình giải mã kiểm tra đầu ra trước khi công bố.
- **Demo công khai** dùng danh sách route cho phép và tách kho phiên khỏi dữ liệu Local. Mock dùng mẫu dựng sẵn hoặc dữ liệu mô phỏng được gắn nhãn.

[Thiết kế hệ thống](docs/ARCHITECTURE.md) · [API](docs/API.md) · [Schema dữ liệu](docs/DATABASE.md) · [Kiểm soát quyền AI](docs/AI_ACCESS_CONTROL.md) · [Bảo vệ Demo công khai](docs/PUBLIC_DEMO_SECURITY.md)

### Cấu trúc thư mục

| Đường dẫn | Nội dung |
| --- | --- |
| [`app.mjs`](app.mjs) | Điểm khởi động của ứng dụng. |
| [`frontend/local/`](frontend/local/) | Giao diện dùng trên Local và hai xưởng Portfolio. |
| [`frontend/demo/`](frontend/demo/) · [`frontend/common/`](frontend/common/) | Demo rút gọn, media mẫu và thành phần giao diện dùng chung. |
| [`backend/`](backend/) · [`shared/`](shared/) | Định tuyến, dữ liệu, xử lý media, worker và quy tắc nghiệp vụ chia sẻ. |
| [`tests/`](tests/) · [`scripts/`](scripts/) · [`docs/`](docs/) | Kiểm thử, công cụ vận hành và tài liệu. |

## Kiểm thử

Các bài kiểm thử tạo kho và cổng riêng. Để chạy các ca giao diện, cài Chrome và đặt `PW` tới module `playwright-core`. Cài PostgreSQL driver bằng `npm ci` trước khi chạy `phase091.mjs`.

```powershell
npm ci
npm install --prefix ./output/test-tools --no-save --package-lock=false playwright-core
$env:PW = (Resolve-Path './output/test-tools/node_modules/playwright-core').Path

npm test
node tests/phase091.mjs
npm run test:demo
node tests/portfolio.mjs
node tests/phase10.mjs
node tests/phase131.mjs
node tests/phase132.mjs
node tests/phase1321.mjs
node tests/phase133.mjs
node tests/phase134.mjs
node tests/phase134-large.mjs
node tests/phase134-browser.mjs
node tests/phase134-cloud.mjs
```

| Lệnh | Phạm vi |
| --- | --- |
| `npm test` | Hồi quy Phase 01–09, gồm dữ liệu dự án, media, Timeline và âm thanh. |
| `node tests/phase091.mjs` | Tích hợp SQLite. Có thể thử PostgreSQL riêng theo hướng dẫn thiết lập. |
| `npm run test:demo` và `node tests/portfolio.mjs` | Demo rút gọn, cách ly phiên xưởng, Mock, luồng khi kín phiên và hướng dẫn trên trình duyệt. |
| `node tests/phase10.mjs` | Xuất MP4 nâng cao, đổi khung và FPS, khôi phục job và thông số đầu ra. Cần FFmpeg có libx264, libx265 và libass. |
| `node tests/phase131.mjs` | Catalog, lựa chọn model, dự toán, ngân sách đồng thời, HTTP giả và MP4 Pipeline Mock. [Các bài thử](docs/PHASE13_1_TESTING.md) |
| `phase134`, `phase134-large`, `phase134-browser`, `phase134-cloud` | [Bốn bước Local](docs/PHASE13_4_TESTING.md), media thật, gói lớn, trình duyệt và HTTP giả. Dành khoảng 1,5 GiB trống cho bài thử gói lớn. |

Một ca nghiệm thu Phase 10 ghép ba clip thành MP4 **12 giây, 1920 × 1080, 30 FPS, đủ 360 frame**, kèm AAC stereo và phụ đề tiếng Việt. [Kết quả kiểm thử](PROGRESS.md#phase-10--xuất-mp4-nâng-cao-trên-máy-cá-nhân)

## Hiện trạng và lộ trình

Local dùng bốn bước kể chuyện. Portfolio giữ các trang biên tập và tour Demo phục vụ trình diễn. Chỉ dùng Mock trong Demo hoặc kiểm thử. [Tích hợp media](docs/MEDIA_AI_INTEGRATION_PLAN.md) · [Lộ trình](ROADMAP.md) · [Nhật ký triển khai](PROGRESS.md)
