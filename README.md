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
| **Demo đầy đủ trên Render** | Dùng cùng giao diện xưởng với dự án mẫu và Mock. Có hướng dẫn, hàng đợi, Timeline và xuất MP4 trong giới hạn của phiên. |
| **Demo rút gọn** | Dùng clip mẫu và bản nháp lưu trong trình duyệt. Có hướng dẫn và tải JSON/SRT. Nút **Mở bản Demo** tự chuyển đến đây nếu hết chỗ mở phiên đầy đủ. |

Hai xưởng trên Render dùng phiên tạm riêng. Bản nháp có thể mất khi phiên hết hạn hoặc dịch vụ khởi động lại. Lần mở đầu có thể chậm khi dịch vụ đang ngủ. [Hướng dẫn Portfolio](docs/PORTFOLIO_GUIDE.md) · [Giới hạn bản công khai](docs/RENDER_DEPLOYMENT.md)

## Quy trình tạo video

| Bước | Bạn có thể làm gì |
| --- | --- |
| **1. Ý tưởng và kịch bản** | Nhập chủ đề, thể loại và yêu cầu sáng tạo. Tự soạn hoặc dùng Mock để thử gợi ý ý tưởng và viết kịch bản. Sửa cảnh, lời thoại và duyệt phiên bản. |
| **2. Tài sản** | Quản lý nhân vật, trang phục, bối cảnh, đạo cụ và ảnh tham chiếu. Liên kết hồ sơ với từng cảnh của bản kịch bản đã duyệt. |
| **3. Storyboard** | Chia cảnh thành shot, đặt thời lượng, góc máy và prompt. Xem animatic, duyệt storyboard và xuất manifest sản xuất. |
| **4. Sản xuất clip** | Nhập clip có sẵn, dựng cục bộ bằng FFmpeg hoặc thử hàng đợi Mock. Giữ các take riêng để so sánh và chọn bản dùng trong phim. |
| **5. Kiểm tra chất lượng** | Kiểm tra thông số media và các dấu hiệu thiếu nhất quán. Xem cảnh báo theo mốc thời gian, sửa lỗi và duyệt take. |
| **6. Timeline, âm thanh và phụ đề** | Sắp xếp và cắt clip theo frame. Thu hoặc nhập lời đọc, trộn nhạc nền, chỉnh âm lượng và phụ đề. Có thể xuất SRT, WebVTT hoặc WAV trên Local. |
| **7. Xuất video** | Kết xuất MP4 bằng FFmpeg. Trên Local có thêm preset YouTube, TikTok, Facebook Reels, bài đăng vuông và cấu hình tùy chỉnh. |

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

Để kiểm thử kết nối văn bản, dùng `Mo-kiem-thu-AI-van-ban.cmd`. Trên Windows, hai launcher kiểm tra cổng trước khi mở SQLite và hàng đợi. Nếu Khung Hình đã chạy đúng chế độ, trình duyệt mở lại phiên đang chạy. Nếu khác chế độ, lưu công việc, chờ xuất video xong, rồi nhấn **Ctrl+C** ở cửa sổ cũ. Cửa sổ mới chờ tối đa hai phút và tự khởi động khi cổng trống. Nếu cổng thuộc dịch vụ khác hoặc không phản hồi, launcher dừng và báo cổng. Trường `liveText` của `/health` là `manual` khi có thể kiểm thử và `disabled` ở chế độ ngoại tuyến. Khóa chỉ tồn tại trong phiên máy chủ.

| Cấu hình | Mặc định và cách dùng |
| --- | --- |
| Địa chỉ | `HOST=127.0.0.1` và `PORT=4286`. |
| Kho dữ liệu | `DATABASE_DRIVER=sqlite` và `STORAGE_PROVIDER=local`. `KH_HOME` có thể trỏ đến thư mục dữ liệu riêng. |
| Chế độ AI | `KH_TEXT_LIVE=0`. Chọn Mock trong **Quản lý API** nếu muốn thử phần gợi ý hoặc biên kịch mà không gọi dịch vụ thật. |
| PostgreSQL cục bộ | Chạy `npm ci`, đặt `DATABASE_DRIVER=postgres` và `DATABASE_URL` theo tài liệu. Có công cụ chuyển dữ liệu SQLite với dry run và đối chiếu sau khi nhập. |

Có thể dùng [`.env.example`](.env.example) làm mẫu cho `.env` cục bộ. SQLite và tệp media nằm trong `data/` và `storage/` dưới `KH_HOME`. Để chuyển dự án kèm clip giữa các máy, dùng **Sao lưu cả video**. Tệp JSON lưu nội dung và tham chiếu media. [Local Mode](docs/LOCAL_MODE.md) · [PostgreSQL](docs/POSTGRESQL_SETUP.md) · [Di chuyển dữ liệu](docs/DATABASE_MIGRATION.md) · [Sao lưu và khôi phục](docs/BACKUP_RECOVERY.md)

### Xưởng sản xuất tự động

Chọn **Xưởng tự động** từ Local để tạo Production Brief và chạy 22 công đoạn, từ ý tưởng đến MP4 cùng gói bàn giao. Chọn **Mock** để thử ngoại tuyến, **Local** để dùng dữ liệu có sẵn. Chế độ bán tự động cho phép chỉnh và duyệt trước khi sản xuất. Màn hình theo dõi hiển thị checkpoint, trạng thái QC, take và liên kết mở trình chỉnh sửa. [Hướng dẫn chạy](docs/AUTOMATED_PRODUCTION.md) · [Bàn giao Phase 11](docs/PHASE11_HANDOFF.md) · [Kiểm thử và benchmark](docs/PHASE11_TESTING.md)

Dùng **Kiểm tra đầu vào** để phối hợp kịch bản, hồ sơ, storyboard, shot, clip, rough cut, Timeline, audio và phụ đề cùng dự án. Phase 11.11 bổ sung ETA theo lịch sử và bảng tài nguyên Local. [ETA](docs/PIPELINE_ETA.md) · [Hiệu năng](docs/PERFORMANCE_OPTIMIZATION.md) · [Tài nguyên](docs/RESOURCE_MANAGEMENT.md)

### Không gian làm việc Phase 12

Từ Dashboard, nhập mô tả hoặc chọn **Nhập kịch bản**, đặt thể loại, thời lượng, tỷ lệ và chọn **Tạo video**. Trong Xưởng tự động, xem từng bước hoặc dùng **Thiết lập nhanh** để kiểm tra đầu vào. Màn hình tiến độ cho phép mở từng nhóm công đoạn, xử lý điểm chờ duyệt và tải MP4 hoặc ZIP. Chọn **Dự án** để tìm, đổi cách hiển thị hoặc quản lý bản nháp. Dùng **Ctrl+K** để tìm màn hình.

Trong Timeline, có thể thu gọn Thư viện và Thuộc tính. Trên desktop, kéo thanh phân cách hoặc dùng phím mũi tên khi thanh có focus để đổi chiều rộng. Chọn **Xuất MP4** để xem preset, kiểm tra tỷ lệ và mở lịch sử xuất. [Luồng sử dụng](docs/USER_FLOWS.md) · [Bàn giao Phase 12](docs/PHASE12_HANDOFF.md)

### Quản lý AI và dự toán Phase 13.1

Mở **Quản lý AI** để xem danh mục provider và model, chọn theo tác vụ, đặt ngân sách và ước tính chi phí trước khi làm video. Ứng dụng hiển thị riêng giá công khai, phần giá chưa xác minh và giá mô phỏng. Pipeline ghim cấu hình model theo lần chạy. Local xử lý media qua FFmpeg và có luồng Mock để xem toàn bộ quy trình với chi phí API bằng 0. [Khởi đầu và dữ liệu kiểm thử](docs/PHASE13_1_HANDOFF.md) · [Dự toán video 5 phút](docs/COST_ESTIMATOR.md)

### Xuất MP4 nâng cao

Trong Local, mở **Timeline → Xuất MP4 → Cấu hình xuất**. Chọn preset hoặc tùy chỉnh độ phân giải, FPS, codec và chất lượng. Khi hàng đợi hoàn tất, tải MP4 và **Thông số JSON** để xem revision của bản dựng, encoder thực tế và mã SHA-256. Luồng CPU đã qua kiểm thử. Tăng tốc đòi hỏi encoder phù hợp với phần cứng và bản FFmpeg đang dùng. [Hướng dẫn xuất video](docs/TIMELINE_RENDER.md)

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
```

| Lệnh | Phạm vi |
| --- | --- |
| `npm test` | Hồi quy Phase 01–09, gồm dữ liệu dự án, media, Timeline và âm thanh. |
| `node tests/phase091.mjs` | Tích hợp SQLite. Có thể thử PostgreSQL riêng theo hướng dẫn thiết lập. |
| `npm run test:demo` và `node tests/portfolio.mjs` | Demo rút gọn, cách ly phiên xưởng, Mock, luồng khi kín phiên và hướng dẫn trên trình duyệt. |
| `node tests/phase10.mjs` | Xuất MP4 nâng cao, đổi khung và FPS, khôi phục job và thông số đầu ra. Cần FFmpeg có libx264, libx265 và libass. |
| `node tests/phase131.mjs` | Catalog, lựa chọn model, dự toán, ngân sách đồng thời, HTTP giả và MP4 Pipeline Mock. [Các bài thử](docs/PHASE13_1_TESTING.md) |

Một ca nghiệm thu Phase 10 ghép ba clip thành MP4 **12 giây, 1920 × 1080, 30 FPS, đủ 360 frame**, kèm AAC stereo và phụ đề tiếng Việt. [Kết quả kiểm thử](PROGRESS.md#phase-10--xuất-mp4-nâng-cao-trên-máy-cá-nhân)

## Hiện trạng và lộ trình

Khung Hình sản xuất video ngoại tuyến và xuất MP4 trên Local. Phase 13.2 bổ sung kết nối Text AI theo phiên, xem trước nội dung và chi phí, viết chương có checkpoint và dùng Cloud riêng cho văn bản trong Pipeline. Bản mặc định giữ Live tắt. Dùng **Quản lý API → Kiểm thử AI văn bản** để xem bộ bài thử. Nghiệm thu tài khoản và chất lượng AI thật do người dùng khởi động riêng. [Bàn giao 13.2](docs/PHASE13_2_HANDOFF.md) · [Lộ trình](ROADMAP.md) · [Nhật ký triển khai](PROGRESS.md)
