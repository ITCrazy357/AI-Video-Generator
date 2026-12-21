# Phase 13.4 và 14 · Nghiệm thu Local

## Phase 14 trên máy

Nhánh `codex/phase-14-local` tách từ `87c8aa6`. Phiên bản `14.0.0-local`. Cổng riêng 4287 qua launcher. Không dùng KH_HOME trỏ vào dữ liệu cá nhân. Phần dưới ghi kết quả của các phiên trước theo thứ tự thời gian.

Chạy trên bản sao tạm có đủ thư mục nguồn và công cụ. Đặt KH_TEXT_LIVE=0, biến PW trỏ vào playwright-core và KH_PHASE133_EVIDENCE trỏ tới thư mục bằng chứng trống. Dùng test harness và cổng loopback. Không dùng wildcard. Không sao chép khóa hoặc .env.

| Đối chiếu | Đã kiểm tra |
| --- | --- |
| Dự án và bốn bước | `node tests/phase134-browser.mjs` kiểm luồng cũ, TXT, thay ảnh, lấy lời đọc, nhánh chờ, hủy qua Enter, tiến độ chậm, dựng lại và mở sau khi đóng. Xem từng kích thước 1366×768, 1920×1080, 390×844. |
| Quyền và giao dịch | `node tests/phase134-cloud.mjs` dùng HTTP loopback và khóa giả. 14 lần tạo giả gồm ca lỗi, 11 lần tra cứu giả. Chặn gửi khi thiếu đơn giá. Kiểm 401/403/429, lệch revision, mất phản hồi, lỗi CDN, restart, đổi ảnh cảnh 3 và đối soát Veo cũ. Không dùng tài khoản thật. |
| FFmpeg và CapCut | `node tests/phase134.mjs` kiểm 288 frame, màu và âm thanh, SRT/VTT, đổi giọng, phục hồi, 30 WAV và 2.880 frame. `node tests/phase134-large.mjs` kiểm ZIP chia hai phần và một tệp 253.440.078 byte xuất vào thư mục. |
| Câu chuyện mới | `node tests/phase14.mjs` dùng truyện **Chuyến đò của An**, 30 cảnh tiếng Việt, 3 nguồn màu lặp có chủ ý. Kiểm văn bản trước ảnh, 30 clip giải nén trước tiếng, hai MP4 720×1280 H.264/AAC 24 FPS, từng cảnh và đủ 120 giây bằng dấu âm 440 và 660 Hz. Không có mục AI, giữ cả 30 liên kết nguồn. Đây là phép đo kỹ thuật, chưa đánh giá giọng thật, hình nhân vật hay khẩu hình. |
| Tương thích | `node tests/phase14-legacy.mjs` kiểm khi thiếu FFmpeg và FFprobe, Range, lưu nháp, nhập clip output/ đã kiểm chủ dự án rồi phục hồi sang ID và media riêng. `node tests/phase1341.mjs` và `node tests/local-launch.mjs` kiểm đường dẫn có dấu, tools/, gốc cũ, biến môi trường và cổng bận. |
| Phản hồi khi chờ AI | `node tests/ai-wait.mjs` với HTTP giả. Kiểm tra lập dự toán, hủy, tạo kịch bản, lỗi ảnh trên màn hình nhỏ, Kling và kiểm tra trạng thái. Thử bỏ cảnh trống, mở lại nháp lỗi và duyệt sau khi sửa. |
| Phiên khách | `npm run test:demo`, `node tests/portfolio.mjs`, `node tests/portfolio-credit.mjs` với PostgreSQL thử riêng. Thử khóa giả và sổ PostgreSQL tạm. Kiểm tra một phiên qua bảy lượt xác nhận với tổng 0,90 USD. Các phiên song song dừng ở trần chung 2 USD, kể cả sau khi mở lại sổ. Khi thiếu cấu hình, khách chỉ thao tác thủ công. Demo luôn dùng Mock. Docker full-portfolio, 512 MiB và 1 CPU, tắt mạng khi chạy. Đã dựng ảnh Tu tiên, nhận ZIP trước MP4 và kiểm Range. |

Bộ hồi quy gồm `npm test`, phase10, phase11, phase11 --media133, phase1111, phase1111-recovery, phase1111-browser, phase1111-eta, phase12, guided-ui, phase131, phase132, phase1321 và phase133. Với PostgreSQL đặt KH_TEST_DATABASE_URL trên loopback, tên database kết thúc bằng _test và tách riêng mỗi bộ. Phase091 dùng KH_PHASE091_PG_URL. Không thay schema. Các lần thử có phí trong tương lai phải do chủ tài khoản [chủ động bật và xác nhận từng dự toán](../user-guide/AI_CONNECTION_MANAGEMENT.md).

### Đo trước và sau

Cùng máy, cùng kịch bản kiểm thử, mỗi bản có kho trống riêng. Hai hàng đầu là trung vị 7 lần gọi API loopback, không tính thời gian trình duyệt vẽ. Các hàng còn lại là một lần mỗi bản. Đơn vị mili giây.

| Phép đo | 87c8aa6 | 14.0.0-local Kling |
| --- | ---: | ---: |
| Danh sách một dự án | 15,99 | 8,49 |
| Mở 30 cảnh | 14,34 | 15,16 |
| Gói CapCut | 2.778 | 475 |
| MP4 lần đầu | 24.211 | 31.180 |
| MP4 sau thay tiếng | 22.397 | 28.126 |

Gói giữ nguyên 150.263 byte. Hai phim có kích thước 2.120.448 và 2.120.493 byte ở cả hai lần đo. Chuẩn bị clip sạch một lần cho mỗi nguồn trong phạm vi gói giúp giảm thời gian khi dùng lại nguồn. Không suy ra mức cải thiện khi mọi clip khác nhau. Lần đo Kling chạy đồng thời với kiểm thử khác, thời gian mở 30 cảnh, dựng và xuất lại đều tăng. Chưa thể tách ảnh hưởng của tải máy.

Bằng chứng tại `output/phase14/evidence-01a29485/kling/` ngoài Git. Dữ liệu thử đã tách khỏi kho cá nhân. Xem [tiến độ](../../PROGRESS.md) cho các giới hạn còn lại.

## Bản vá 13.4.3 · Kling AI

Phase 14 tiếp tục dùng Kling AI trực tiếp. Các chi tiết Veo ở phần bản gốc 13.4 chỉ còn giá trị lịch sử.

- Trên bản sao tạm với KH_TEXT_LIVE=0, chạy `node tests/phase134-cloud.mjs` bằng khóa giả. Chặn fetch ngoài các đích giả lập và chuyển toàn bộ HTTP về loopback. Kiểm OpenAI và Kling riêng, tài khoản và hạn ngạch, giá trống chỉ tra cứu, 3–15 giây, từ chối xác nhận cũ, khởi động lại giữa tác vụ, mã sai, URL sai miền, chuyển hướng, giới hạn dung lượng, tải và giải mã MP4. Khi mất phản hồi, đổi giá không cho gửi lại. Phân biệt clip đã nhập và phí cần đối soát.
- SQLite 10 và PostgreSQL 17 tạm trên loopback cùng đạt. Mỗi lần chạy có 14 lượt tạo giả và 11 lượt tra cứu giả, gồm các lỗi chủ đích. Thử riêng giao dịch Veo chờ có mã, từ chối đối soát khi thiếu bằng chứng, giữ phiên bản cũ và không gọi Google. Chrome 390 px kiểm giá dấu phẩy, khóa Kling độc lập, bật Live riêng và web storage.
- Đạt `npm test` 16/16, phase131, phase132, phase1321, phase133, phase134, phase134-browser, phase1341, local-launch, test:demo và portfolio. Xem ảnh Cài đặt trên desktop, mobile và bước Clip. Chưa kiểm dịch vụ thật, giá tài khoản, URL CDN thực hoặc chất lượng AI.

## Bản gốc 13.4

Mốc bắt đầu `f5ae43f` trên main, cây làm việc sạch. Thực hiện trên `codex/phase-13-4`. Không push, merge, deploy, thay đổi Render, gọi dịch vụ AI thật hoặc dùng khóa thật. Không thay schema SQLite 10 và PostgreSQL 006.

## Đối chiếu trước triển khai

| Quyết định | Đường dẫn | Lý do |
| --- | --- | --- |
| Giữ | backend/repository.mjs, backend/recovery.mjs, backend/pipeline/worker.mjs, backend/timeline*.mjs, backend/video-package.mjs | Dùng lại revision, sao lưu, nguồn bất biến, hàng đợi, lease, SSE, giải mã và bộ ghi ZIP. |
| Gộp | frontend/local/home, pipeline, settings, timeline và backend/http/assets.mjs | Local mở cùng quy trình bốn bước từ các URL cũ. Ba mục chính và Ctrl+K dùng chung liên kết. Portfolio giữ tiền tố phiên và các trang cũ. |
| Xóa | backend/openrouter.mjs, tests/live-openrouter.mjs, backend/text/adapters.mjs, backend/ai/registry.mjs, frontend/local/settings | Loại đường gửi, tra cứu, tùy chọn và dự toán nhà cung cấp ngoài phạm vi. Không dùng TTS, Vision, nhạc AI hay lip-sync trong luồng mới. |
| Bổ sung | shared/story.mjs, backend/pipeline/story*.mjs, backend/ai/story*.mjs, backend/ai/veo.mjs | Liên kết câu, cảnh, clip, nguồn ảnh và giọng ngoài. Tách lời và tư liệu khỏi render. Mỗi yêu cầu trả phí có quyền riêng, dự toán và giao dịch. |

## Từ giao diện đến đầu ra

- `frontend/local/pipeline/workspace.js` nạp Dự án, Tạo video hoặc Cài đặt. Không chạy các listener của trang cũ ở Local. Vẫn giữ các module cũ vì Portfolio, Demo và bộ thử Mock dùng trực tiếp. Kết quả thử giao diện Mock cũ không thay thế bài nghiệm thu Local.
- `POST /pipeline` với op story dùng bản ghi dự án hiện có. Mỗi lần lưu tạo revision trong scripts, giữ studio và take cũ. Khi mở kịch bản trước 13.4, chuyển nội dung sang biểu mẫu để duyệt, không tự duyệt hoặc tự mua clip. Bản phục hồi có ID dự án và media mới. Không tự nối lại yêu cầu mất phí từ bản sao.
- Worker dùng phiên còn hiệu lực khi thực hiện submit hoặc poll. Ledger giữ quyền gửi duy nhất, mã Veo và trạng thái chờ qua restart. Không tự phát lại thao tác thanh toán. Bản clip mới nằm trong video_imports và được liên kết ở shots[].takes. Bản sản xuất gắn storyboard cũ vẫn dùng video_versions.
- FFmpeg tạo sequence mới, ghim revision và chạy từ FINAL_RENDER. Xác minh SHA-256, frame, kích thước, tốc độ khung hình, thời lượng, codec và âm thanh trước khi công bố. Giọng ghép theo thứ tự xác nhận, chỉ đệm phần lẻ của một frame. Khi cùng số tệp và cảnh có thể khớp theo từng cảnh. Nhánh cũ vẫn giới hạn 24 đoạn ở Brief và chặn cắt lời. Luồng mới hỗ trợ tối đa 100 tệp qua Timeline.
- CapCut kiểm chủ dự án, ID nguồn và SHA-256. Chỉ lấy clip đã duyệt, giữ nguyên nguồn, mặc định bỏ tiếng và luồng phụ đề. Không thể xóa chữ đã ghi trực tiếp lên khung hình nguồn. Clip giao nguyên thời lượng nguồn, CSV cho biết mốc dùng. Tách ZIP theo ngưỡng 240 MiB, một tệp quá lớn sẽ chuyển cả gói sang thư mục Local.
- [Luồng sử dụng](../user-guide/USER_FLOWS.md) · [API](../architecture/API.md) · [Cấu hình](../user-guide/AI_CONNECTION_MANAGEMENT.md) · [Model và nguồn giá](../architecture/MEDIA_AI_INTEGRATION_PLAN.md).

## Kiểm thử đã chạy

Windows, Node.js 22.23.2, Chrome hồ sơ tạm, FFmpeg và FFprobe thật. Chạy từ bản sao mã trong TEMP, kho và cổng riêng. Với UI cần đặt PW tới playwright-core. Bộ Cloud chặn fetch ngoài fixture loopback và giả lập lệnh lấy token ADC. Giữ môi trường thử riêng, không chạy wildcard.

| Lệnh hoặc bộ thử | Kết quả quan sát |
| --- | --- |
| node --check và git diff --check | Đạt trên các module thay đổi và phần diff. |
| Mo-ung-dung.cmd trong TEMP và node tests/local-launch.mjs | Đạt. Mở trang Dự án, xác minh health, ready, Live tắt. Cổng có tiến trình khác được bảo vệ. |
| npm test | Đạt 16/16 bộ Phase 01–09, gồm 03.1 và 04.1 sau khi sửa điều hướng cũ và chờ đúng ô mô tả. |
| npm run test:demo và node tests/portfolio.mjs | Đạt. Phân tách phiên, từ chối truy cập Cloud, tour, tải lại, khi hết phiên và bản rút gọn. |
| phase10 | Đạt các ca xuất, kiểm tra video và hủy. |
| phase11, phase1111, phase1111-recovery, phase1111-eta, phase1111-browser | Đạt trên kho tạm. Đầu vào, hàng đợi, SSE, hai tab, khôi phục, ETA theo dữ liệu đo. |
| phase12 và guided-ui | Đạt. Phase 12 kiểm giao diện Mock trước đây. Guided UI kiểm ba mục, chuyển bước và giữ dự án ở 1366, 768, 390, 360 px. |
| phase131, phase132, phase1321, phase133 | Đạt. Quyền, ngân sách, giao dịch, lỗi giả, khôi phục và kiểm tra DPAPI Windows bằng khóa giả trong TEMP. Kiểm Cài đặt trên bảy kích thước. |
| node tests/phase11.mjs --media133 | Đạt Mock 12, 30, 300 giây với 288, 720, 7.200 frame. Bộ bàn giao cũ của phim 300 giây loại các WAV riêng theo giới hạn dung lượng. Đã kiểm riêng cách chia gói 13.4. |
| node tests/phase134-browser.mjs | Đạt ở 1366×768, 1920×1080 và 390×844. Mở dự án cũ và tạo mới, tải lại, TXT, ảnh, dựng clip tĩnh, phát video trong Chrome, tải tư liệu, MP4 không lời, thêm MP3, quay lại từ Cài đặt và Tiếp tục. |
| node tests/phase134.mjs | Đạt. Ba nguồn đỏ, lục, lam có tiếng. ZIP thiếu cảnh và đủ cảnh trước MP4, giải nén và đếm 96 frame mỗi clip sạch. MP4 720×1280 H.264/AAC, 24 FPS, 288 frame, đúng thứ tự màu, kiểm sóng 500 Hz và phụ đề ghi hình. Chặn giọng 13 giây trên hình 12 giây. Đo đầu ra im lặng, thay giọng, trộn nhạc và VTT. Phục hồi, nhân bản, chặn nguồn khác dự án và giữ lịch sử nhà cung cấp cũ. Bản 120 giây ghép đủ 30 WAV, giải mã 2.880 frame, không có lệnh AI. |
| node tests/phase134-large.mjs | Đạt với M4A tạo bằng FFmpeg. Hai tệp 670 và 680 giây thành hai ZIP độc lập. Tệp 1.320 giây sau chuẩn hóa đạt 253.440.078 byte, gói chuyển sang thư mục và kiểm bản sao. Cần khoảng 1,5 GiB trống trong TEMP. |
| node tests/phase134-cloud.mjs | Đạt trên HTTP giả. Xem trước và hủy ở mobile, từ chối provider cũ, trần thấp, 401/403/429, xác nhận cũ, lặp yêu cầu, mất mạng sau gửi, restart, poll khi thiếu MP4, OpenAI văn bản và hai dạng ảnh, Veo một clip rồi các clip còn thiếu. Chỉ ảnh cảnh 3 thay đổi. 12 yêu cầu tạo giả gồm các lỗi chủ đích, 5 lần tra cứu giả. |
| PostgreSQL 16 Alpine | Đạt phase091, phase131, phase132, phase1321 và phase134. Mỗi bộ có database riêng trên container tạm loopback, đã dừng container. Không dùng database cá nhân. |

Kết quả trích từ log, 18 ảnh giao diện, bốn MP4 kỹ thuật, hai ZIP và danh sách SHA-256 nằm trong `output/phase134/evidence-01a292e4` tại máy thử, ngoài Git. Phim thử là màu và sóng âm tổng hợp, không đại diện chất lượng kể chuyện hoặc AI.

## Giới hạn và sự cố

- Lần đầu chạy bài 13.4, tiến trình cha nạp module database trước khi đặt KH_HOME và đã mở SQLite mặc định. Máy chủ con cùng các thao tác tạo dữ liệu dùng TEMP. Khi kiểm tra, WAL rỗng, bản sao đọc riêng có schema 10 và integrity_check đạt. Không thấy dấu hiệu migration hay ghi bản ghi thử vào kho cá nhân. Không có đối chiếu từng byte với ảnh chụp trước sự cố. Đã chuyển sang import động sau khi đặt kho tạm và thêm kiểm tra đường dẫn.
- Đã dùng FFprobe sẵn có trên máy vì thư mục dự án thiếu công cụ. Không đưa binary, database, khóa, phim thử hoặc ảnh chụp vào Git.
- Chưa kiểm tài khoản, quyền model, hạn ngạch, SKU theo giây, hóa đơn, chất lượng ảnh hoặc clip thật. Tạo Veo bị chặn khi chưa xác minh giá và hạn ngạch. Không chạy CapCut, không kiểm khớp khẩu hình hoặc từng từ. Không thử tải Render và không triển khai.
