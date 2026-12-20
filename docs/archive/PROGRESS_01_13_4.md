> Lưu trữ đến Phase 13.4. Xem [bối cảnh hiện tại](../../PROJECT_CONTEXT.md) và [tiến độ](../../PROGRESS.md).

# Phase 13.4 · Xưởng kể chuyện trên Windows · 20/12/2026

- Nhánh local `codex/phase-13-4` từ `f5ae43f`. Gộp Local thành Dự án, Tạo video và Cài đặt. Giữ Portfolio và trang Mock cách ly. Không push, merge, deploy hoặc thay đổi Render.
- Bốn bước dùng chung ID và revision. Lời đọc theo vai, ảnh tham chiếu được chọn, take từng clip, giọng nhập ngoài, phụ đề, MP4 xác minh và gói CapCut độc lập. Giữ SQLite 10 và PostgreSQL 006.
- OpenAI trực tiếp và Google Veo với dự toán, quyền, sổ phí và xác nhận từng lượt. Gỡ adapter và script Live OpenRouter. Chỉ kiểm bằng HTTP giả. Chưa xác minh quyền và giá trên tài khoản thật, chặn tạo Veo khi chưa đủ điều kiện.
- Hồi quy 16/16, Demo, Portfolio, các bộ 10–13.4 và PostgreSQL tạm đạt trong phạm vi ghi ở [biên bản kiểm thử](../development/PHASE13_4_TESTING.md). Đã sửa thứ tự nạp module của bài thử sau khi tiến trình cha mở SQLite mặc định ở lần đầu. Không thấy dấu hiệu thay đổi dữ liệu cá nhân. Xem [cách sử dụng](../user-guide/USER_FLOWS.md) và [điều kiện mở từng kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md).

# Phase 13.3 · Quản lý kết nối và trải nghiệm AI · 20/12/2026

- Kiểm tra lại 13.2.1, gồm 16 tệp sửa và một bài thử mới. Commit riêng `c5c2bd9`. Roadmap trước đó gom chung media ở 13.3+, nay tách kết nối thành 13.3 và giữ media cho các đợt tiếp theo.
- Một launcher Local, quyền Cloud theo phiên, tùy chọn DPAPI, thẻ ý tưởng và kịch bản theo revision, dự toán và hướng dẫn chín bước. SQLite 10, PostgreSQL 006, không đổi schema.
- [Kết quả, giới hạn và bàn giao](PHASE13_3_TESTING.md) · [Hướng dẫn](../user-guide/AI_CONNECTION_MANAGEMENT.md) · [Kế hoạch media](../architecture/MEDIA_AI_INTEGRATION_PLAN.md). Ngoại tuyến, không dùng tài khoản hay khóa thật. Chưa bắt đầu Phase 14.

# Phase 13.2.1 · Phục hồi Gateway và đối soát ngoại tuyến · 20/12/2026

- Trước sửa, nhánh main sạch tại `daeb093`. Giữ nguyên phiên Local cổng 4286. Không dùng kho đang chạy để thử. Không đổi schema SQLite 10 hay migration PostgreSQL 006.
- Gộp giữ ngân sách và nhận quyền gửi vào cùng transaction. Token đã tồn tại không kích hoạt adapter lần nữa. Khôi phục khoản giữ cũ chưa gửi nếu có đủ bằng chứng, giữ ngân sách cho `SUBMITTING` quá hạn chuyển sang `UNKNOWN` và không tự gửi lại. [Quy tắc phục hồi](../architecture/BILLING_RECONCILIATION.md)
- Quản lý API hiển thị riêng thông tin catalog, adapter, model đã kiểm tra kết nối và kết quả đã lưu trong phiên. Giao dịch văn bản thiếu mã có thể đối soát ngoại tuyến bằng chứng từ do người dùng kiểm tra. Lưu dấu băm mã chứng từ, kiểm tra trùng và cập nhật lịch sử cùng transaction. Giao diện giữ cách xem lịch sử với máy chủ cũ.
- [Kiểm thử](PHASE13_2_TESTING.md) trên bản sao trong TEMP, Node 22.23.2, Chrome hồ sơ tạm, FFmpeg, SQLite và cụm PostgreSQL 18 tạm trên loopback. Phase 13.1, 13.2 và 13.2.1 đạt trên cả hai database. Lượt thử Chrome 390 px ban đầu timeout khi tìm nhãn chọn giao dịch. Đổi sang tìm combobox theo tên truy cập, chạy lại đạt trên cả hai. Đã thử hủy xác nhận, xác nhận không tính phí, ghi phí khi mất mã, từ chối chứng từ trùng và từ chối phiên bản cũ.
- Hồi quy Phase 01–09 đạt 16/16. Sau khi bổ sung quét muộn cho lần khởi động lại sớm và tương thích giao diện với server cũ, chạy lại riêng Phase 04.1, 07.1, 13.1, 13.2, 13.2.1, Demo 09.2, Portfolio, guided-ui, local-launch, 11 và 12 đều đạt. Pipeline và UI xuất MP4 Mock 12 giây, 288 frame và ZIP.
- Chỉ dùng Mock, HTTP giả và dữ liệu thử. Mô phỏng gián đoạn bằng cách kết thúc tiến trình thử và kiểm tra mốc hết hạn bằng đồng hồ giả định. Chưa xác minh tài khoản, hóa đơn hoặc chất lượng đầu ra thật. Không có phí AI. Chưa triển khai Phase 13.3.

# Khởi động Local trên Windows · 16/12/2026

- Tái hiện thông báo khởi động chung khi cổng đã bị chiếm. Chưa xác minh nguyên nhân trên máy người dùng.
- Hai launcher dùng CRLF và kiểm tra /health trên loopback trước khi khởi tạo dữ liệu. Dùng lại phiên cùng chế độ, chờ tối đa hai phút nếu cần đổi chế độ và báo lỗi khi không xác nhận được dịch vụ. Không dừng tiến trình khác hoặc tự ý mở kho mới. Hiển thị mã lỗi cục bộ cho sự cố cổng, tệp và SQLite.
- Trên Linux, Node.js với kho tạm đạt tests/local-launch.mjs, tests/phase071.mjs và tests/phase132.mjs. Đã thử dịch vụ lạ, dùng lại cả hai chế độ, chờ chuyển chế độ và SQLite phiên bản cao hơn. Chưa chạy tệp CMD trực tiếp trên Windows. Không gọi API AI thật.

# Giao diện hướng dẫn từng bước · 16/12/2026

- Trang chủ Local có ba bước, hướng dẫn tạo MP4 và tùy chọn thể loại, phong cách thu gọn. Thanh bên gom tám công cụ theo thứ tự sản xuất. Ctrl+K vẫn tìm toàn bộ màn hình.
- Quản lý API mở thẳng Kết nối AI văn bản ở Local, có Kiểm thử AI văn bản, Dự toán chi phí và Nâng cao. OpenAI là lựa chọn ban đầu cho văn bản Cloud chưa cấu hình. Giữ nhà cung cấp đã chọn và đường dẫn từng nhóm. Không thay đổi thông tin xác thực, backend hay dữ liệu.
- Xưởng tự động có hướng dẫn từng bước. Màn hình xác nhận tách nguồn văn bản và video, tránh hiển thị miễn phí khi chọn Cloud cho văn bản trên video Mock. Xóa dự toán và kết quả kiểm tra cũ khi sửa đầu vào.
- Đã thử bằng Chromium trên Linux với kho tạm, SQLite và FFmpeg. `node tests/guided-ui.mjs` đạt ở 1366, 768, 390 và 360 px, kiểm tra bảy nhóm AI, chuyển chế độ, các bước và trường hợp kết hợp Cloud với Mock. Phase 12 xuất MP4 Mock 12 giây, 288 frame, ZIP. Phase 13.1, 13.2 và Portfolio đạt với dữ liệu thử.
- Lượt hồi quy 01–09 đầu tiên đạt 15/16. Phase 03.1 ngầm dựa vào thứ tự nhà cung cấp, đã sửa bài kiểm thử chọn OpenRouter và model giả lập một cách tường minh. Chạy lại riêng Phase 03.1 đạt 8/8 và Phase 04.1 đạt 18/18. Không dùng khóa thật, không gọi API trả phí. Chưa kiểm tra trên Windows hay điện thoại vật lý trong lượt này.

# Phase 13.2 · Text AI, kịch bản và Pipeline · 16/12/2026

- Bản sao trước sửa gồm source ở commit `92ab39e` và SQLite online. Kiểm tra toàn vẹn đạt, không có lỗi khóa ngoại, 6 dự án. Các thao tác có ghi chạy trong kho thử riêng.
- Chuyển Text AI Cloud sang Gateway và Cost Ledger. Bổ sung kiểm tra model, giá, trần ngân sách, xác nhận nonce gắn với revision, ghi phí khi đầu ra sai, vài trạng thái đối soát và bảo vệ khi restart. Lịch sử Xưởng cũ tiếp tục đọc được. [Chi phí và đối soát](TEXT_AI_COST_MANAGEMENT.md)
- Bổ sung đề xuất nhân vật, bối cảnh, shot, visual/motion prompt và storage theo revision. Hồ sơ đã có, prompt đã khóa và kịch bản đã duyệt được bảo vệ. Quy trình chương lưu từng phần. Ca 5 phút khớp 7.200 frame ở 24 FPS. [Ngữ cảnh](../architecture/STORY_CONTEXT.md) · [Kịch bản dài](../architecture/LONG_FORM_GENERATION.md)
- Pipeline cho phép chọn riêng văn bản Cloud với nguồn video Mock hoặc Local. Hàng đợi chờ xác nhận của người dùng cho ý tưởng/kịch bản. Bài thử xác nhận một lần gửi qua HTTP giả và giữ điểm chờ duyệt kịch bản. Tài sản, storyboard và prompt riêng vẫn có thể xử lý từ Xưởng biên kịch trước khi chuyển sang bước dựng.
- Kiểm thử Phase 13.2 chạy SQLite, PostgreSQL Docker loopback và Chrome desktop/mobile. Đã sửa lỗi màn hình bài thử khi chưa chọn dự án. Máy chủ bàn giao giữ Live tắt, có một dự án mẫu với ngân sách 0,10 USD. Ảnh, backup và log ở `output/phase132/`. [Các bài kiểm thử](PHASE13_2_TESTING.md)
- Khi chạy hồi quy song song, bài trình duyệt Phase 12 bỏ lỡ trạng thái ngắn Đang chạy dù backend đã hoàn thành kịch bản và tiến tới Chờ duyệt. Bài thử giờ xác nhận phản hồi khởi động HTTP và đúng ID lần sản xuất, rồi tiếp tục yêu cầu kiểm tra điểm duyệt và MP4 đầu ra.
- Kết nối bằng tài khoản thật, đơn giá thực tế theo route, phát âm, chất lượng kịch bản và hóa đơn thật còn chờ người dùng tự nghiệm thu. Chi phí API trong lượt triển khai là 0 USD. [Cách thử lần đầu](LIVE_TEXT_AI_TESTING.md)

# Phase 13.1 · Nền tảng provider, danh mục model và chi phí AI · 16/12/2026

- Thêm Gateway nội bộ, catalog ngoại tuyến, định tuyến theo tác vụ và phạm vi, metadata AI theo công đoạn của Pipeline và các tab quản lý AI của Phase 12. Khóa và quyền chạy giữ cơ chế Phase 04.1. [Kiến trúc](../architecture/AI_PROVIDER_ARCHITECTURE.md) · [Chọn model](MODEL_SELECTION.md)
- Thêm bảng giá có nguồn và version, dự toán cho bảy mốc từ 12 giây tới 30 phút, chính sách ngân sách theo phạm vi, giữ chi phí bằng transaction và đối soát `UNKNOWN`. SQLite v10 và PostgreSQL migration 006 đã qua bài kiểm thử. Transfer giữ nguyên 32 bảng ứng dụng và bỏ trống quyền sở hữu dữ liệu cũ. [Kiểm thử](PHASE13_1_TESTING.md)
- Kiểm tra PostgreSQL lần đầu gặp `ENOSPC` khi chép WAV kiểm thử 5 phút trên ổ C. Chuyển kho thử sang ổ F và chạy lại thành công, gồm phục hồi backup media, revision giữa hai tab và recovery worker sau restart. Đối chiếu kho SQLite gốc với backup trên `projects`, `scripts`, `assets` và `project_snapshots`. Số lượng và hash nội dung khớp, 6 dự án, schema gốc 8 và không có lỗi khóa ngoại ở thời điểm kiểm tra.
- Hồi quy Phase 01–09 đạt 16/16. Các bộ mở rộng Phase 09.1, 09.2, Portfolio, 10, 11, 11.11 và 12 chạy với dữ liệu tạm. Pipeline Phase 13.1 đã tạo MP4 bằng FFmpeg, 12 giây, 24 fps và giải mã đủ 288 frame. Nhật ký chạy Mock ghi 0 USD API. Ảnh trình duyệt và media thử ở `output/phase131/`.
- Live, model Cloud thực, đối soát qua provider và refresh catalog chưa mở. [Nguồn nghiên cứu](AI_PROVIDER_RESEARCH.md) · [Bàn giao](PHASE13_1_HANDOFF.md)

# Phase 12 · Xưởng video và giao diện Portfolio

- Sao lưu mã nguồn ở mốc `0cb3759b302cb22be0092612129c6749272128b7` và tạo bản sao SQLite có integrity hợp lệ. Dùng app loopback và kho tạm cho mọi ca có ghi.
- Đã triển khai hệ thống màu và điều hướng chung, Dashboard, quản lý dự án dạng lưới/danh sách, wizard sáu bước và monitor có tám nhóm công đoạn. Thêm mục lục cảnh, chỉnh panel Timeline, preset MP4 trực quan, mở cửa sổ API giữ bản nháp và cập nhật Portfolio.
- Bằng chứng trước/sau, MP4, ZIP, JSON và log ở `output/phase12`. Chrome xuất mẫu 12 giây, giải mã đủ 288 frame. Hồi quy Phase 01–09 đạt 16/16. Portfolio giữ hai chế độ, giới hạn phiên, tour 9 bước và Demo rút gọn. Các container thử được build cục bộ.
- Các lỗi phát hiện và đã xử lý gồm icon thu gọn quá khổ, CTA Portfolio thiếu tương phản, huy hiệu Live bị ẩn, xung đột selector danh mục thư viện, bố cục wizard nhảy lúc tải và video phân cảnh tải metadata ngoài vùng nhìn.
- Các việc nghiệm thu còn mở được ghi trong [bàn giao](PHASE12_HANDOFF.md). Dùng [hướng dẫn](../user-guide/USER_FLOWS.md), [kiểm thử](PHASE12_TESTING.md) và [benchmark](../development/UI_PERFORMANCE.md) khi lặp lại.

# Phase 11.11 · Ổn định và tối ưu pipeline

- Sao lưu 302 file source đang làm, SQLite và 110 tệp liên quan. SQLite kiểm tra toàn vẹn và khóa ngoại đạt, giữ 6 dự án. Bản sao xưởng mẫu mở lại đủ 22 công đoạn.
- Kiểm tra đầu vào kết hợp. Bổ sung hồ sơ nhân vật và bối cảnh, shot, prompt, ảnh, clip theo shot, rough cut, audio và phụ đề. Dùng lại những phiên bản thuộc cùng dự án.
- Tính ETA theo lịch sử, đo thời gian xử lý, tốc độ, tài nguyên, trạng thái queue và SSE. Công cụ kiểm tra tệp tạm tùy chọn chuyển bản dư vào thư mục phục hồi.
- Thêm index SQLite 009 và PostgreSQL 005. Chọn ứng viên trong một truy vấn, ghi stage theo lô và giới hạn cache SQL. ZIP ghi theo luồng và dùng đúng tên theo generation. [Số đo đối chứng](../development/PERFORMANCE_OPTIMIZATION.md)
- Đã kiểm shutdown bình thường, worker restart, SQLite bận, media lỗi, mất kết nối và reload hai tab. Docker và URL Render hiện hành có kết quả riêng. [Ma trận nghiệm thu](PHASE11_TESTING.md)
- Soak 30 phút 11 giây hoàn thành 301 lượt, 34 lần restart và không có lượt lỗi. Ca chạy song song được xác minh lại sau sửa với 120 lượt trong 5 phút 3 giây, không có lượt lỗi. [Báo cáo kiểm tải](SOAK_TEST_REPORT.md)
- ETA trên dữ liệu mới dự báo còn 2.087 ms, thực tế 2.870 ms, sai số 783 ms ở ca ghi nhận. Mẫu cũ chỉ có timestamp được loại khỏi lịch sử tính ETA. [Cách tính và giới hạn](../architecture/PIPELINE_ETA.md)

# Phase 11 · Xưởng sản xuất tự động

- **11.1** — Đối chiếu main và commit Phase 10 với GitHub. Kiểm kê điểm bàn giao và API trong [bản kiểm kê](../architecture/PIPELINE_ARCHITECTURE.md). Sao lưu riêng dưới output, mở lại SQLite schema 7 với 4 dự án, integrity và foreign key đạt. Đối chiếu 73 tệp kho media, 3 clip mẫu, 30 tệp dữ liệu và 4 tệp cấu hình. Đã thử giải nén source và so với commit.
- **11.2–11.4** — Thêm Production Brief, mẫu, ba chế độ, đồ thị 22 công đoạn, SQLite 008 và PostgreSQL 004. Worker gọi dịch vụ nội bộ để lưu kịch bản, khóa storyboard, lập manifest, sản xuất clip và kiểm tra QC.
- **11.5–11.7** — Thêm checkpoint theo job, lease, token chống trùng, lệnh bảo vệ bằng revision, cấp duyệt và theo dõi SSE. Bản sao toàn kho đã phục hồi đúng batch video. Ca tạo lại một shot trong 50 giữ checksum 49 take. Giao diện đo trên Chrome desktop 1536 × 960 và mobile 390 × 844.
- **11.8–11.9** — Xuất MP4 12 giây, 30 giây dọc và 5 phút ngang. Có WAV, phụ đề, manifest SHA-256 và ZIP. Thay nhạc nền tạo phiên bản mix riêng. Sửa kiểm QC độ phân giải dọc theo kích thước đã xác định và sửa khung cuối bị hụt khi FFmpeg đổi FPS trên Windows.
- **11.10** — Portfolio Mock xuất được 288 frame trong phiên riêng, kiểm giới hạn và chặn Cloud. Demo rút gọn hiển thị tiến độ mô phỏng. Hồi quy 16/16 Phase 01–09, Phase 10 và Portfolio cục bộ đạt. PostgreSQL 17 cục bộ đã kiểm chuyển 29 bảng, phục hồi tác vụ và xuất video dọc 900 frame. Docker build đạt và xuất được 288 frame với giới hạn 512 MiB và 0,1 CPU. [Chi tiết kiểm thử và benchmark](PHASE11_TESTING.md)
- **Thử lỗi và giới hạn** — Đã mô phỏng ổ đĩa hết chỗ, FFmpeg thoát lỗi, SQLite rollback và lease hết hạn. Hai worker trên cùng SQLite giữ được một batch và một render job. Pipeline đã kiểm Mock giới hạn lượt, tạm ngừng, video hỏng và timeout theo cơ chế đối soát. Cần đo tải kéo dài và lặp lại benchmark media theo từng cấu hình. Phase 12 đề xuất gom điểm duyệt và tác vụ sửa lỗi vào dashboard. Chi phí API đợt này bằng 0.

# Phase 10 · Xuất MP4 nâng cao trên máy cá nhân

- **README** — Viết lại trang giới thiệu GitHub, bổ sung đường dẫn Demo, quy trình tạo video, ví dụ đầu ra, cách chạy Local và Docker, kiến trúc và kiểm thử. Đã kiểm tra liên kết nội bộ, khởi động SQLite trên kho tạm và xác nhận trang chọn xưởng cùng Demo rút gọn trên Render trả HTTP 200.

- **Cách dùng** — Timeline → Xuất MP4 → Cấu hình xuất → Đưa vào hàng đợi. Chọn YouTube, TikTok, Facebook Reels, bài đăng vuông hoặc tùy chỉnh. Mặc định giữ cách xuất cũ. Bản nâng cao có thông số JSON, SHA-256, trạng thái nháp và tên tệp riêng. Xem [hướng dẫn](../architecture/TIMELINE_RENDER.md) và [API](../architecture/API.md).
- **Xử lý** — Giữ revision gốc và mốc mẫu 48 kHz, kiểm QC khi lấy job, dùng thông số đã chuẩn hóa cho kiểm trùng, đổi khung và FPS trước khi ghi phụ đề. FFmpeg xác minh tệp sau khi mã hóa. Dừng máy chủ sẽ ngắt xử lý Timeline, để lần khởi động sau lấy lại job khi lease hết. Hủy thủ công kết thúc job. Không thêm migration hoặc gọi AI.
- **Bài kiểm tra mới** — `node tests/phase10.mjs` tạo kho thử riêng. Ba clip `demo/1..3.mp4` ở 720p/24, nhạc mẫu và ba dòng chữ tiếng Việt cho ra 1920 × 1080, 30 FPS, 360 frame. FFprobe xác nhận cả H.264 và AAC stereo 48 kHz bắt đầu từ 0 và dài 12,000 giây. Sau restart, cùng job hoàn tất ở lượt xử lý thứ hai, giữ cấu hình và cho cùng SHA-256 với lượt bình thường. Tác vụ hủy không công bố tệp.
- **Ca ngắn** — Nguồn 13 frame ở 24 FPS cho 16 frame dọc ở 30 FPS, 33 frame dọc ở 60 FPS và 16 frame vuông ở 30000/1001. Kiểm điểm ảnh ở góc và giữa với hai cách đổi khung. Giải mã lại đủ 13 frame ở 2560 × 1440 H.265 và 3840 × 2160 H.264. Kiểm đầu vào sai, phát lại token, đổi cấu hình cùng token, bảo toàn revision, hộp thoại 1366 × 900 và 390 × 844, tải JSON và so checksum.
- **Hồi quy** — Đạt 16/16 bộ Phase 01–09, Phase 09.1 SQLite, Demo 09.2 và Portfolio. Trong kiểm thử Portfolio có sẵn, chờ đúng phản hồi tạo ý tưởng và chờ form khôi phục sau sự kiện đóng hướng dẫn. Cả hai xưởng khách từ chối cấu hình xuất nâng cao. Sau chỉnh sửa xử lý dừng Timeline, chạy lại Phase 10, Phase 08 resilience, Phase 09 mix và Portfolio.
- **Phạm vi** — Linux, Node.js 24.24.0, FFmpeg 7.1.6, SQLite và Chromium headless. Dùng tên lệnh tương thích Windows cho các bộ cũ. Kiểm CPU và tự chuyển về CPU, mô phỏng chọn GPU thành công. Chưa đo GPU vật lý, Windows, phim dài 4K, PostgreSQL hoặc Docker trong lượt này. Các ca ngắt đột ngột ở Production và QC cũ có log đóng database, đã khôi phục thành công. Không deploy lại Render. Phase 11 chưa triển khai.

# Phase 09.4.4 · Hướng dẫn tương tác trong Demo

- Thêm nút **Hướng dẫn tạo video** và chín bước làm nổi bật các thao tác từ chủ đề, ý tưởng và kịch bản tới xuất MP4. Demo rút gọn minh họa cùng quy trình bằng clip mẫu và hướng dẫn tải JSON/SRT.
- Hộp thoại giữ focus, hỗ trợ Tiếp theo, Quay lại, Hoàn tất và Esc. Hướng dẫn không gọi Mock, tạo job hoặc ghi bản nháp. [Hướng dẫn Portfolio](../user-guide/PORTFOLIO_GUIDE.md)

# Phase 09.4.3 · Một nút mở Demo

- Hai lựa chọn dùng chung giới hạn phiên. Khi hết chỗ hoặc máy chủ không mở được phiên Demo mới, nút **Mở bản Demo** chuyển tới `/preview`. Phiên Demo đang hoạt động vẫn vào xưởng đầy đủ. Bỏ liên kết Demo trùng trên màn hình báo bận.
- Bổ sung kiểm thử HTTP và Chrome cho nút Demo khi đủ ba phiên, phân biệt khách mới và khách đã có phiên. [Kiểm tra sau phát hành](../development/RENDER_DEPLOYMENT.md)

# Phase 09.4.2 · Xưởng chỉnh sửa và Demo cùng giao diện

- Trang /portfolio mở xưởng chỉnh sửa hoặc Demo đầy đủ. Hai lựa chọn dùng chung màn hình và quy trình Local, lưu SQLite và media theo cookie riêng. Trang /preview tiếp tục phục vụ Demo rút gọn khi kín phiên.
- Xưởng chỉnh sửa khởi tạo dự án trống. Bảy nhóm AI kiểm tra qua Phase 04.1 và báo cần API key trước khi chạy. Xưởng công khai giữ Live tắt và từ chối lưu khóa. Bản Demo chạy Mock trên dữ liệu mẫu.
- Thêm tạo kịch bản thủ công từ Xưởng biên kịch. Kiểm thử Chrome đã đi từ dự án trống đến bản nháp, tự duyệt và lập storyboard cục bộ. Nút tạo ý tưởng, viết kịch bản và AI Director hiển thị đúng yêu cầu API. Một trình duyệt mở được hai phiên riêng. Kiểm thử HTTP xác nhận Mock, FFmpeg nhập MP4, Range và phân tách media. [Hướng dẫn Render](../development/RENDER_DEPLOYMENT.md)

# Phase 09.4 · Portfolio dùng giao diện Local

- Sửa lỗi trang chủ trả JSON 503 khi đã kín ba phiên. Trang chào chỉ cấp workspace khi người xem chọn Mở xưởng chỉnh sửa. Khi đầy, bản Demo tại `/preview` vẫn cho xem mẫu và dựng thử mà không chiếm phiên chỉnh sửa.

- Đưa các màn hình Local lên cấu hình Portfolio, gồm dự án mẫu, Xưởng biên kịch, storyboard, kiểm tra chất lượng và Timeline. Mỗi phiên có SQLite và media tạm riêng. Tắt API key và kết nối mô hình. Biên kịch dùng Mock. [Cấu hình Render](../development/RENDER_DEPLOYMENT.md)
- Kiểm thử hai phiên độc lập, từ chối đọc dự án và media của phiên khác, chặn đường dẫn nội bộ, từ chối API key, tạo ý tưởng Mock và nhập video bằng FFmpeg. Kiểm tra Chrome và chạy lại bộ kiểm thử trên Docker Linux với 512 MiB RAM và 0,1 CPU.

# Phase 09.4 · Nghiệm thu bản Demo rút gọn · 15/12/2026

## Đã xác minh trên Render

- [Website công khai](https://khung-hinh-portfolio.onrender.com/) hoạt động qua HTTPS. Đối chiếu với [nguồn 09.3](https://github.com/ITCrazy357/AI-Video-Generator/commit/e87debeb472509a77dfae26de137f69afa58f901). HTML trang chủ cùng ba MP4 và nhạc M4A tải về khớp bản trong repository. Không suy ra mã commit của backend chỉ từ endpoint readiness.
- Trang chủ, `/ready`, `/health`, `/demo/config` và danh mục mẫu trả 200. Ứng dụng báo `demo`, Live tắt. Ba lời gợi ý từ `/demo/mock` có chi phí báo cáo bằng 0. Mỗi tệp media trả đúng 128 byte đã yêu cầu ở vị trí 128–255, trạng thái 206. FFmpeg giải mã cả ba video, mỗi video 288 frame H.264, 12 giây với AAC.
- Chromium 1366 × 900 với hồ sơ tạm đã thử sửa cảnh, nhân vật và prompt, hàng đợi Mock, xem clip, QC, sửa phụ đề, phát Timeline qua mốc 4 giây, tải JSON/SRT, đọc lại nội dung đã sửa, reload và reset. Chromium mô phỏng 390 × 844 mở đủ ba mẫu và tạo dự án tạm từ ý tưởng Mock đến storyboard. Chưa thử điện thoại vật lý.
- Trên một kết nối HTTPS đã mở qua proxy kiểm thử, trung vị ba GET là 83,4 ms cho HTML, 67,6 ms cho `/ready` và 64,2 ms cho `/health`. Kết nối mới có chi phí riêng. Trong hai lượt Chromium desktop, bảng mẫu xuất hiện sau 12,1 và 12,74 giây tính cả kết nối. Không dùng số đo này làm cam kết tốc độ.
- Sau 16 phút không gửi yêu cầu từ phiên kiểm thử, kết nối proxy và TLS mất 5,983 giây. Hai GET /ready tiếp theo trả 200 sau lần lượt 255,7 ms và 160,0 ms, rồi GET trang chủ trả 200 sau 77,2 ms. Tổng thời gian đến readiness đầu tiên khoảng 6,24 giây. Không có dữ liệu xác nhận dịch vụ thực sự đã ngủ hay có người khác truy cập trong khoảng này.

## Sửa trên bản tiếp theo

- Tái hiện khi lập storyboard từ cuối kịch bản. Trên viewport 390 × 844, đầu vùng chỉnh sửa nằm khoảng 1.691 px phía trên màn hình. Điều hướng bây giờ đưa bước mới về vùng nhìn thấy và chuyển focus đến nút tương ứng. Vị trí đo sau sửa khoảng 61 px từ mép trên. Lưu nội dung trong cùng bước không tự cuộn về đầu.
- Tải sớm module và hai JSON cần cho trang chủ. Chromium cục bộ, hồ sơ mới từng lượt, 1366 × 900, độ trễ giả lập 80 ms, tải xuống 10 Mbit/s, tải lên 5 Mbit/s. Đo từ đầu điều hướng đến khi đủ ba thẻ dự án xuất hiện trong DOM, chạy xen kẽ 7 lượt mỗi bản. Trung vị giảm từ 524,9 xuống 326,2 ms. Cần đo lại trên Render sau khi phát hành bản sửa.
- Kiểm thử Demo cục bộ đạt gồm kiểm tra vị trí bước mới trên mobile. Benchmark 1, 3, 5 và 10 phiên Chromium cục bộ trên Node không giới hạn CPU bằng Docker, không gặp timeout phát video mẫu hoặc Timeline.
- Hồi quy Local đạt **16/16** trên Linux. Dùng Chromium qua Playwright, ánh xạ ffmpeg.exe tới FFmpeg cục bộ và dùng unzip -Z1 cho thao tác liệt kê ZIP của tar.exe. Lượt đầu thiếu tar.exe nên ba bài ZIP lỗi. Sau khi bổ sung công cụ tương đương, cả 16 bộ đạt. Khi thử ngắt giữa job, log Local có cảnh báo worker truy cập database đã đóng. Các ca khôi phục vẫn đạt. Tích hợp SQLite Phase 09.1 đạt, không chạy lại PostgreSQL hoặc Docker trong đợt này.
- [Hướng dẫn phát hành](../development/RENDER_DEPLOYMENT.md) và `node tests/phase094.mjs` dành riêng cho Demo công khai. Thêm `--match` để đối chiếu HTML và JavaScript với checkout. Nhánh so khớp đã được kiểm tra cục bộ với cả phiên bản đúng và sai. Auto-deploy tắt theo Blueprint. Không đổi cấu hình tài nguyên, cơ sở dữ liệu hay quyền hiển thị GitHub.

# Phase 09.3 · Chuẩn bị GitHub

- `.gitignore` chặn công cụ Windows, database cục bộ, log, tệp tạm, báo cáo kiểm thử và cấu hình editor cục bộ. Giữ media chạy Demo và các fixture Phase 05–06 được kiểm thử độc lập sử dụng.
- Chuyển 49 tệp vào `frontend/local/` theo màn hình, `frontend/demo/`, `frontend/common/`, `shared/` và `docs/`. Giữ launcher cùng URL trang và media hiện có. Router ánh xạ các tài nguyên cho phép và chuyển hướng đường dẫn module cũ. [Bản đồ thư mục](../../README.md#kiến-trúc)
- Sau khi sắp xếp, hồi quy Local đạt 16/16 bộ, tích hợp SQLite Phase 09.1 và bộ Demo Phase 09.2 trên Chrome đều đạt. Image Docker Demo đã chạy thử, trả media Range qua URL cũ và chặn các đường dẫn nội bộ. Local và Demo đã khởi động lại ở cổng 4286 và 4287. Nhật ký cục bộ nằm ở `output/structure-regression.log`.
- Chuẩn bị Blueprint Render Free cho nhánh `main`, dùng Dockerfile và build context ở gốc. Origin mặc định lấy từ `RENDER_EXTERNAL_URL` khi chạy Demo production trên Render. Auto-deploy tắt và health check dùng `/ready`. [Cấu hình Render](../development/RENDER_DEPLOYMENT.md)

# Phase 09.2 · Local Production và Portfolio Demo · 15/12/2026

- Tách hai đường khởi động bằng `APP_MODE` phía server. Local giữ launcher, editor và đường dữ liệu SQLite/PostgreSQL trên cổng 4286. Demo chạy cổng 4287, chỉ phục vụ tài nguyên công khai và Mock văn bản qua allowlist. Profile `APP_MODE=local NODE_ENV=production` giữ khóa readiness Phase 09.1. [Kiến trúc](../architecture/ARCHITECTURE.md) · [Feature flags](../development/FEATURE_FLAGS.md)
- Có ba mẫu Chuyến tàu cuối, Bình giữ nhiệt và Vòng nước. Demo hỗ trợ bản nháp theo trình duyệt, sửa kịch bản, hồ sơ, storyboard, chỉnh Timeline, phát media mẫu, xuất JSON/SRT và khôi phục. Mock ý tưởng/kịch bản có cấu trúc, hàng đợi video mô phỏng. QC kiểm liên kết bản dựng, còn ví dụ nhận xét hình ảnh có nhãn MOCK. [Hướng dẫn Demo](../architecture/DEMO_MODE.md) · [Nguồn media](../development/DEMO_DATA.md)
- Kiểm thử Chrome desktop và viewport 390 px, hai profile hoàn toàn riêng, storage bị từ chối, tải JSON/SRT có chỉnh sửa, reset, restart, cache, Range, body limit, rate limit, Origin và route riêng tư. Kiểm tra các cấu hình Demo không an toàn bị từ chối. [Dashboard](../../output/phase092/demo-dashboard.png) · [Timeline](../../output/phase092/demo-timeline.png) · [Giao diện di động](../../output/phase092/demo-mobile.png)
- Hồi quy SQLite Phase 01–09 đạt 16/16 qua lượt chạy chính và lượt chạy lại Phase 02. Sửa fixture Phase 02 để chờ khóa SQLite khi worker đang ghi rồi chạy lại đủ 26 kiểm tra. Phase 09 đạt video 12 giây, 13 giây, 300 giây và 300,3 giây. Tích hợp 09.1 đạt SQLite và PostgreSQL 17 Docker, gồm backup/restore, 25 bảng khớp checksum, rollback, xung đột hai tab và phục hồi job WAV sau restart. Sau thay đổi preview, chạy lại Phase 08 và phần SQLite của Phase 09.1 trong terminal đặt `APP_MODE=demo` để xác minh các fixture vẫn chọn Local. FFmpeg giải mã đủ 288 frame và 12 giây cho cả ba MP4 mẫu. [Tích hợp 09.1](../../output/phase092/postgres-integration.json)
- Sao lưu trước sửa và xác minh SQLite bằng integrity check và foreign-key check. Giao diện Local mở được dự án đã lưu, ghi nhận bốn dự án. [Source](../../output/phase092/source-before-092.tar.gz) · [SQLite](../../output/phase092/sqlite-before-092.sqlite) · [Ảnh Local](../../output/phase092/local.png)
- Chuẩn bị Docker Demo và mẫu cấu hình Render. Chưa push GitHub, triển khai Render, kết nối Neon/B2 hay gọi AI thật. Phase 09.3 kiểm quyền repository và biến runtime Render, sau đó xác minh health, Range và URL truy cập. [Chuẩn bị Render](../development/RENDER_DEPLOYMENT.md)

## Phạm vi thay đổi Phase 09.2

- Thêm `portfolio.html`, `portfolio.css`, `portfolio.js`, `portfolio-media/`, `backend/http/demo-router.mjs`, `backend/text/errors.mjs`, `render.yaml`, `README.md`, `tests/phase092.mjs` và `tests/benchmark092.mjs`.
- Cập nhật `app.mjs`, `backend/config.mjs`, router Local, bộ xử lý văn bản, launcher, nhãn chế độ trên editor, player Timeline, Dockerfile, cấu hình mẫu, metadata package và fixture hồi quy. Dùng lại module tài sản, storyboard, audio, phụ đề và Timeline. Không di chuyển source hay migration đã có.
- Cập nhật bốn tài liệu quản lý cùng audit, sơ đồ kiến trúc, cấu hình môi trường và kế hoạch deploy. Bổ sung [Local](../user-guide/LOCAL_MODE.md), [Demo](../architecture/DEMO_MODE.md), [feature flags](../development/FEATURE_FLAGS.md), [dữ liệu mẫu](../development/DEMO_DATA.md), [portfolio](../user-guide/PORTFOLIO_GUIDE.md), [Render](../development/RENDER_DEPLOYMENT.md) và [an toàn công khai](../architecture/PUBLIC_DEMO_SECURITY.md).

## Benchmark Demo Phase 09.2

Docker Desktop Linux, image Demo chạy bằng user `node` với 512 MiB và 0,1 CPU. Đo từ lúc gọi Docker đến khi ready mất 3,145 giây. Restart và nhận lại cùng ETag mẫu mất 5,608 giây. Bộ nhớ đỉnh 20,76 MiB. CPU trung bình trong lượt benchmark là 3,07% của một lõi. Docker báo image 61.859.064 byte và dữ liệu mẫu tổng cộng 355.431 byte. Đối chiếu 23 tệp dưới `/app`, gồm frontend, module tối thiểu và mẫu công khai. [Chỉ số container](../../output/phase092/docker-bench.json) · [Danh sách image](../../output/phase092/image-inventory.txt)

| Thao tác | 1 phiên | 3 phiên | 5 phiên | 10 phiên |
| --- | ---: | ---: | ---: | ---: |
| Dashboard | 335,1 / 335,1 | 621,2 / 628,7 | 1081,8 / 1117,1 | 2412,3 / 2856,7 |
| Mở dự án mẫu | 88,0 / 88,0 | 58,9 / 71,8 | 285,7 / 364,2 | 528,8 / 745,7 |
| Mở Storyboard | 151,0 / 151,0 | 51,2 / 55,1 | 254,3 / 265,9 | 552,3 / 687,9 |
| Mở Timeline và hình sẵn sàng | 104,6 / 104,6 | 123,1 / 144,2 | 236,8 / 303,3 | 803,3 / 4110,6 |
| Bắt đầu phát video mẫu | 589,5 / 589,5 | 412,8 / 431,6 | 755,2 / 820,9 | 1101,5 / 1512,2 |
| Bắt đầu phát Timeline | 278,6 / 278,6 | 281,3 / 299,0 | 468,9 / 782,7 | 2625,2 / 3643,9 |
| API đọc cấu hình | 38,1 / 38,1 | 14,3 / 20,5 | 38,1 / 91,2 | 22,5 / 1061,3 |
| Range 8 KiB | 13,5 / 13,5 | 17,7 / 17,8 | 32,6 / 232,8 | 25,4 / 145,5 |
| API Mock văn bản | 36,7 / 36,7 | 14,8 / 24,3 | 65,5 / 102,7 | 34,6 / 130,4 |

Các ô là p50 / p95 theo mili giây. Mỗi nhóm đo một lượt trên mỗi phiên Chrome mở đồng thời trên cùng host. Nhóm nhỏ nên p95 là giá trị lớn nhất. Trước sửa buffering có 5/10 phiên Timeline chờ quá 15 giây trong lượt so sánh. Bản cuối đạt 10/10 và bài kiểm thử xác nhận player phát qua điểm cắt shot. Số đo bao gồm Chrome và Docker Desktop cục bộ. Cần đo lại cold start và tải Internet ở Phase 09.4. Demo không chạy job render video phía server. [Lượt trước sửa preview](../../output/phase092/browser-bench-before-preview.json) · [Lượt bàn giao](../../output/phase092/browser-bench.json)

# Phase 09.1 · Production Readiness và Database Migration · 15/12/2026

- Rà kiến trúc Windows, SQL, browser storage, workers, khóa AI, media và quyền truy cập. Giữ giao diện và SQLite schema 7. Production chỉ mở health/readiness trước khi có xác thực và luồng B2 bền vững. [Audit](PRODUCTION_READINESS.md)
- Dùng Node HTTP với lớp database bất đồng bộ. Có profile development/test/production, Docker Linux, FFmpeg, cấu hình PostgreSQL TLS và ownership nullable. Không tạo tài khoản hoặc gán bản ghi cũ. [Cấu hình](../development/ENVIRONMENT_SETUP.md) · [PostgreSQL](../development/POSTGRESQL_SETUP.md)
- PostgreSQL 17 chạy trong Docker riêng. Dry run và migration từ bản sao SQLite hiện tại đối chiếu 25 bảng và 254 dòng theo checksum. Chạy lại trả verified-existing. pg_dump và pg_restore sang database thử mới cho cùng checksum. Kiểm thử cưỡng bức lỗi giữa lô đã rollback. [Migration](../development/DATABASE_MIGRATION.md) · [Đối chiếu nhập](../../output/phase091/source-migration.json) · [Đối chiếu khôi phục](../../output/phase091/postgres-restore.json)
- Tích hợp SQLite/PostgreSQL kiểm xung đột revision, backup/restore media, hủy ngoại lệ trong transaction và phục hồi lease của job WAV 5 phút sau restart. [Kết quả tích hợp](../../output/phase091/integration.json)
- Docker 512 MiB và 0,1 CPU. 100 lượt readiness với 5 luồng kiểm thử đo p95 99,7 ms. PostgreSQL thương lượng TLS 1.3, và kiểm thử từ chối hostname sai. FFmpeg Linux mã hóa 288 frame ở 320×180 thành 12 giây trong 32,8 giây, đỉnh bộ nhớ container khoảng 88,8 MiB. Số liệu đo local, không đại diện cho tải nhiều người dùng. [Probe](../../output/phase091/docker-probe.json) · [FFmpeg](../../output/phase091/docker-ffmpeg.json)
- Hồi quy SQLite đạt 16/16 bộ Phase 01–09. Hai bộ Phase 09 cũng đạt khi chạy riêng trên mã sửa lỗi. Đã sửa phản hồi danh sách giọng đến muộn làm gián đoạn micro và bỏ lượt phân tích loudness khi timeline hoàn toàn im lặng. PostgreSQL 17 đạt Phase 06, 07, 08, 09 và bài tích hợp 09.1. FFmpeg Linux ghi phụ đề tiếng Việt làm thay đổi khung hình ở mốc thử. [Tổng hợp kiểm thử](../../output/phase091/verification.json) · [Audit theo tệp](../../output/phase091/source-audit.json)
- Chưa gọi Neon, B2 hoặc AI thật. Live tắt. Không push, không deploy Render. [Kế hoạch triển khai](DEPLOYMENT_PLAN.md)

# Phase 09 · Âm thanh, lồng tiếng và phụ đề · 14/12/2026

- Checkpoint [source, SQLite và media](../../data/backups/pre-phase09-2157a705/manifest.json) tạo trước sửa. Đã giải nén bản sao thử, đối chiếu dữ liệu 25 bảng, integrity, khóa ngoại và SHA-256 của bản xuất Timeline cũ. Schema SQLite tiếp tục là 7.
- [Bản sao Chuyến tàu cuối](http://127.0.0.1:4286/timeline.html?id=86bea9a4-8897-49c1-a9e4-7d6a55a743c3&sequence=b03be73e-22c1-48f5-a48a-aac5d120eba1&audio=1) revision 4. Hai giọng English từ Windows Speech đọc bản demo cục bộ, kèm phụ đề tiếng Việt. Phát lại [MP4](../../output/phase09/Chuyen-tau-cuoi-Phase09.mp4), [WAV tổng](../../output/phase09/Chuyen-tau-cuoi-master.wav), tải [SRT](../../output/phase09/Chuyen-tau-cuoi.vi.srt), [VTT](../../output/phase09/Chuyen-tau-cuoi.en.vtt) và [manifest](../../output/phase09/Audio-Mix-Manifest.json). Có bảy WAV nhóm và MP4 không ghi phụ đề. Bản sao xuất ở chế độ nháp, giữ bốn cảnh báo QC. Đối chiếu lại timeline gốc theo document, revision và QC.
- Bản nháp xuất 640×360, H.264/AAC 48 kHz, 24 FPS, 288 frame. WAV master đạt -16,00 LUFS và -2,83 dBTP. AAC giải mã đo -16,05 LUFS và -2,81 dBTP.
- Kiểm mốc đầu, giữa, cuối cho các bản 12 giây, 13 giây, 5 phút / 50 clip và 9.000 frame ở 30000/1001. WAV đạt 576.000, 624.000, 14.400.000 và 14.414.400 mẫu mỗi kênh, không có đệm cuối. PTS audio/video đầu bằng 0. Chênh phát hiện tín hiệu chuẩn +2 mẫu ở mỗi mốc. Phần đệm AAC lần lượt 512, 640, 512 và 448 mẫu. Fixture âm và hình tổng hợp được dùng để đo đồng bộ.
- Hồi quy ngoại tuyến 12/12 bộ Phase 01–07.1, cộng 5 nhóm Phase 08 và kiểm thử restart/hủy render. Đã sửa mất một frame khi đặt scale trước lọc FPS, và thiếu import trong xử lý sự kiện tiến trình waveform. Bản thử 13 giây xác nhận trim 336 xuống 312 frame. Benchmark đo metadata riêng cho 10, 50, 100, 500 clip.
- Luồng dùng thật cục bộ gồm thu/nhập take, waveform, mix, SRT/VTT, WAV nhóm, ghi phụ đề bằng FFmpeg, backup/restore và Windows Speech với giọng phù hợp. Nhập bản thu với thiết bị giả lập trong Chrome phục vụ kiểm thử. Mock tạo tín hiệu sóng thử có nhãn. AI Cloud TTS/STT/nhạc/lip-sync kiểm quyền qua Phase 04.1, chưa có adapter. Máy thử hiện có giọng Windows tiếng Anh, chưa có tiếng Việt.
- Preview trình duyệt có đồng hồ chung, seek theo mốc, tối đa hai clip nạp trước và dừng âm khi hình chờ dữ liệu. Phép đo thiết bị dùng Chrome desktop và viewport mobile, chưa dùng điện thoại hoặc mic thật. WAV hoặc MP4 FFmpeg là đầu ra kiểm chuẩn hóa và giới hạn đỉnh. [Hướng dẫn](../user-guide/AUDIO_WORKSPACE.md).
- Cả 9 lần seek quanh điểm cắt đều có hình đúng mốc. Đo từ thao tác đến hình sẵn sàng trên cùng bản dựng, trung vị 55 ms ở Phase 08 và 44 ms ở Phase 09. Đo mới trong player 4–76 ms. Test độc lập 12 giây và 5 phút ghi nhận thời gian waveform 345 ms và 731 ms, heap JS lần lượt khoảng 4,9 MB và 4,5 MB. [Đo điểm cắt](../../output/phase09/seek-at-cuts.json), [đồng bộ và trình duyệt](../../output/phase09/verification/evidence.json).
- Đã kiểm nhập nguồn 44,1/48 kHz mono/stereo, chọn luồng thứ hai, từ chối tệp hỏng/không audio, tách âm không nhân đôi, hạ nền khi hai câu chồng, tắt thoại, WAV im lặng, MP4 dọc 144×256, mất media, restart WAV, hủy và thử lại. [Đo mix](../../output/phase09/verification/mix.json).
- Ứng dụng chạy loopback 4286, FFmpeg có sẵn, Live tắt. Không dùng model hoặc API thật. Chi phí API phát sinh 0. Phase 10 để dành.

# Phase 07.1 và 08 • Tái cấu trúc và Timeline Editor • 14/12/2026

## Phase 07.1

- Đánh giá cấu trúc dự án theo luồng từ kịch bản tới nguồn TimeLine, định tuyến, ranh giới media, kho SQLite, backup, hàng đợi và giao diện. Dùng ROADMAP và hợp đồng bàn giao Phase 06–07 làm phạm vi triển khai. [Bản đồ kiến trúc](REFACTOR_071.md).
- Sao lưu [source, media và SQLite](../../data/backups/pre-phase07.1-2026-12-14-9f4f8be5/manifest.json) trước sửa. Kiểm SHA-256 từng tệp, đối chiếu 21 bảng và kiểm tra toàn vẹn SQLite. Source có 183 mục, media và lịch sử có 245 mục.
- Tách startup, HTTP request, định tuyến, phục vụ tệp, SSE và thông số worker dùng chung. Giữ tên route, launcher, lược đồ schema 6 và chức năng cũ. Thêm bài byte Range/HEAD, tệp riêng tư, Origin, cookie và SSE.
- Chạy 12/12 bộ hồi quy trong bản sao mã nguồn và kho thử riêng. Chỉ bắt đầu Phase 08 sau khi toàn bộ bộ kiểm thử thành công. Không có lỗi hồi quy ở mốc này.

## Phase 08

- [Bản dựng mẫu Chuyến tàu cuối](http://127.0.0.1:4286/timeline.html?id=89150bdd-6866-463e-bcf3-b7881299cc87&sequence=753e3b7a-568b-4445-a456-cff978eb1ccf) lấy take từ storyboard qua Video Assembly Manifest, đối chiếu Quality Approval Manifest. Take nguồn không được sửa và trạng thái QC không bị đổi. Xuất mẫu dùng xác nhận bản nháp.
- Timeline có track video/ảnh, audio, phụ đề, kéo/di chuyển clip, trim, split, xóa dồn, lớp phủ, hòa tan, fade, âm lượng, khóa, marker, zoom, preview, undo/redo, tự lưu và lịch sử. Import audio/ảnh/video, SRT, JSON bản dựng và MP4. Media nguồn vẫn bất biến. [Cách dùng](../user-guide/TIMELINE_EDITOR.md).
- FFmpeg render theo revision có token chống trùng, lease, SSE, retry và hủy. Giải mã lại [video mẫu](../../examples/phase08/Chuyen-tau-cuoi-Timeline.mp4) xác nhận 640×360, 24 FPS, 288 frame, 12,00 giây và AAC 48 kHz. Bản mẫu có lớp hình kết, hòa tan 12 frame, âm nền tổng hợp cục bộ và phụ đề tiếng Việt. [SRT](../../examples/phase08/Chuyen-tau-cuoi-Timeline.srt), [JSON](../../examples/phase08/Chuyen-tau-cuoi-Timeline.json), [desktop](../../examples/phase08/desktop.png), [mobile](../../examples/phase08/mobile.png), [xuất MP4](../../examples/phase08/export.png).
- SQLite schema 7 có 25 bảng. Bản sao [pre-v6](../../data/backups/pre-v6-393739ae-a7c2-4e79-b171-eb9c30e9020a.sqlite) có SHA-256 khớp. So sánh theo cột cũ khớp cả 21 bảng trước tạo demo. Vẫn giữ 3 dự án, kiểm tra integrity và FK đạt. Full Backup và nhân bản giữ media, revision và bản xuất Timeline.
- Kiểm thử 5 nhóm tính năng và 1 nhóm phục hồi/hủy job. Đã xác minh âm thanh có tín hiệu, ảnh chồng và phần phụ đề burn-in qua mẫu pixel. Đã thử kéo, trim, undo/redo trong Chrome, kiểm tra viewport 320/390/768 px. Chạy lại 12/12 bộ cũ trên schema 7. [Nhật ký](../../examples/phase08/regression.txt).

## Lỗi đã xử lý và giới hạn

Đã xử lý khung JPEG từ Phase 06 bị FFmpeg tự chọn image2 ngoài whitelist bằng cách chỉ định decoder JPEG pipe, và kiểm thử cả JPEG lẫn PNG. Ứng dụng phục vụ loopback 4286, FFmpeg có sẵn, Live tắt. Không sử dụng API/model thật.

Preview tương tác dùng decoder trình duyệt nên có thể trễ nhẹ ở đường cắt. MP4 đã render là tệp cần xem để xác nhận frame. Mỗi Timeline hỗ trợ 16 track, 500 clip và tối đa 120 tệp nguồn khác nhau mỗi lượt render. Có hòa tan và fade; mix cục bộ hiện dùng gain cố định theo clip. Không thử trên điện thoại vật lý.

# Phase 07 • Kiểm tra chất lượng và tính liên tục • 14/12/2026

## Kết quả

- [Ứng dụng](http://127.0.0.1:4286/health) đang chạy schema 6 với 21 bảng. Bản sao [schema 5](../../data/backups/pre-v5-ea2fe3dd-1118-4306-bb34-4a29adc7659d.sqlite) có SHA-256 khớp. Đối chiếu 17 bảng cũ theo toàn bộ cột cũ trước khi chạy demo. Integrity và FK đạt.
- Đã mở [Kiểm tra chất lượng • Rough Cut Chuyến tàu cuối](http://127.0.0.1:4286/quality.html?id=89150bdd-6866-463e-bcf3-b7881299cc87&board=34077882-e193-49a4-b050-5dab7907b1c9&version=11&run=f2c5a5e0-5e12-43f6-b2aa-d5816db4df58). Giải mã 640×360, 24 FPS, 288 frame, 12,00 giây. 4 WARNING, 2 INFO, không có lỗi kỹ thuật mức ERROR/CRITICAL, giữ 4 ảnh bằng chứng. 4 take có lượt phân tích riêng và trạng thái NEEDS_REVIEW. Demo giữ nguyên video và không thay người dùng xác nhận ngoại lệ.
- [PDF A4](../../examples/phase07/Quality-Report.pdf), [JSON](../../examples/phase07/Quality-Report.json), [CSV](../../examples/phase07/Issues.csv), [HTML](../../examples/phase07/Quality-Summary.html), [Evidence ZIP](../../examples/phase07/Frame-Evidence.zip) và [Quality Approval Manifest](../../examples/phase07/Quality-Approval-Manifest.json). [Desktop](../../examples/phase07/desktop.png), [mobile](../../examples/phase07/mobile.png), [hàng đợi](../../examples/phase07/queue.png), [so sánh](../../examples/phase07/rough-comparison.png), [bằng chứng](../../examples/phase07/evidence.png), [Vision guard](../../examples/phase07/vision-guard.png).
- Local gồm giải mã, lấy mẫu, metrics, phụ thuộc metadata, ZIP, snapshot, lịch sử, sửa cục bộ qua take mới và báo cáo. Manual quyết định duyệt, ngoại lệ và chọn take. Nguồn MOCK chỉ trả kịch bản định trước và không tính điểm. Vision Cloud/Local inference chưa có adapter; Live tắt và 0 lượt API thật.

## Kiểm thử

Chạy tests/phase07.mjs, tests/phase07-controls.mjs và tests/benchmark07.mjs bằng Node 22.23.2 và Chrome trên kho tạm. Các ca A–G đạt, gồm kiểm tra 288 và 7.200 frame, bộ dữ liệu 30 video, take mới làm lượt cũ OUTDATED, recovery, snapshot, backup/restore/duplication, thiếu khóa Vision và điều hướng. Ca bổ sung tắt giữa lúc FFmpeg chạy thật, phục hồi đúng item, khóa token và giới hạn ưu tiên, pause, resume, cancel. SSE đã reconnect trong Chrome khi backend đổi. Cả 9 bộ cũ từ Phase 01 đến Phase 06 và bộ media đều trả mã 0. [Nhật ký](../../examples/phase07/tests.txt).

## Detector

30 video tổng hợp với nhãn, thông số và dung sai trong [labels.json](../../examples/phase07/dataset/labels.json). Xem [toàn bộ chỉ số theo nhóm](../../examples/phase07/detectors.json).

| Tín hiệu | TP | FP | TN | FN | Precision | Recall | F1 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Màn đen | 1 | 0 | 4 | 0 | 100% | 100% | 100% |
| Màn trắng | 1 | 0 | 1 | 0 | 100% | 100% | 100% |
| Đứng hình | 1 | 2 | 2 | 0 | 33% | 100% | 50% |
| Mờ | 0 | 0 | 2 | 1 | — | 0% | 0% |
| Nhấp nháy | 1 | 0 | 1 | 0 | 100% | 100% | 100% |
| Điểm cắt | 1 | 1 | 1 | 0 | 50% | 100% | 67% |
| Nhảy chuyển động | 0 | 0 | 0 | 1 | — | 0% | 0% |
| Trùng SHA-256 | 1 | 0 | 0 | 0 | 100% | 100% | 100% |
| Gần trùng theo nhiều mẫu | 1 | 0 | 1 | 0 | 100% | 100% | 100% |

Mỗi hàng chỉ có vài ca có nhãn. Precision không xác định nếu không phát hiện ca nào. Bộ dữ liệu chưa tách được tập hiệu chỉnh và tập đánh giá độc lập. Sửa detector flicker để theo dấu đảo chiều qua đoạn ổn định rồi chạy lại. Không dùng các tỷ lệ này để khẳng định độ chính xác trên phim thật.

## Benchmark metadata

Ba lượt cho mỗi mức. Các phép đo là median; heap lấy sau GC. Hàng đợi tạm dừng nên không gồm thời gian decode.

| Shot | Tạo queue ms | Đọc state ms | Tải UI ms | Xuất JSON ms | Heap MiB |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 12,39 | 6,84 | 269,43 | 16,00 | 2,21 |
| 50 | 12,11 | 10,79 | 276,76 | 20,81 | 2,65 |
| 100 | 12,57 | 15,19 | 281,79 | 29,40 | 3,13 |
| 500 | 40,84 | 20,33 | 481,19 | 82,57 | 7,18 |

## Benchmark giải mã thật

| Media | Quick ms | Standard ms | Deep ms |
| --- | ---: | ---: | ---: |
| Rough Cut 12 giây | 334 | 314 | 503 |
| Clip 30 giây | 963 | 760 | 1.538 |
| Clip 60 giây | 1.166 | 1.206 | 3.276 |
| Rough Cut 5 phút, 7.200 frame | 1.156 | 1.598 | 4.239 |
| 720p, 6 giây | 562 | 640 | 644 |
| 1080p, 6 giây | 782 | 752 | 1.202 |

Đo một lượt mỗi tổ hợp. Cache hit 18/18 khi chạy lại cùng clip/cấu hình trong cùng dự án. Node peak RSS khoảng 164 MiB theo high-water mark của tiến trình thử. Không gồm CPU/RAM FFmpeg. Có thời gian chờ, số frame mẫu mỗi giây, đọc cache, byte media, byte ảnh và thời gian xuất báo cáo trong [benchmark.json](../../examples/phase07/benchmark.json).

## Giới hạn và bước tiếp

FFprobe chưa có trên máy, đường metadata có hỗ trợ khi binary sẵn nhưng kết quả hiện tại dùng fallback FFmpeg. Probe fallback không có mọi trường audio duration, average FPS hoặc rotation nếu stream không báo. Tỷ lệ fade/đứng hình và độ nét chỉ là chỉ dấu. Không có nhận dạng danh tính, optical flow, hiểu động tác hoặc so khớp prompt bằng Vision thật. So sánh hiệu chỉnh sai lệch timestamp nhưng chưa khóa hai decoder vào cùng clock. Kiểm tra responsive dựa trên viewport Chrome. Bộ benchmark chưa đo riêng tài nguyên tiến trình FFmpeg.

[Tài liệu](../architecture/QUALITY_CONTROL.md). Đề xuất Phase 08 đọc Video Assembly Manifest và Quality Approval Manifest khi mở Timeline Editor, hiển thị take thiếu/cũ/cần sửa và giữ dấu ngoại lệ cạnh mỗi shot. Dừng triển khai ở Phase 07.

# Phase 06 • Sản xuất video và hàng đợi render • 14/12/2026

## Kết quả và phạm vi

- Ứng dụng đang phục vụ tại cổng 4286 với schema 5 và FFmpeg 7.1. Live Text tắt, Cloud Video chưa có adapter. Không sử dụng khóa, tải model hoặc gọi dịch vụ AI.
- Đã mở [Sản xuất video • Chuyến tàu cuối v11](http://127.0.0.1:4286/video-production.html?id=89150bdd-6866-463e-bcf3-b7881299cc87&board=34077882-e193-49a4-b050-5dab7907b1c9&version=11). Batch mẫu 64e3ebff-58c3-41c0-a16d-875679761713 có bốn take Mock hoàn thành và được duyệt kỹ thuật. Không sửa storyboard nguồn. [Desktop](../../examples/phase06/desktop.png), [mobile](../../examples/phase06/mobile-preview.png), [hàng đợi](../../examples/phase06/queue.png), [nhập video](../../examples/phase06/import.png), [so sánh](../../examples/phase06/compare.png) và [hộp thoại quyền AI](../../examples/phase06/cloud-guard.png).
- Đã giải mã xác minh [Rough Cut 12 giây](../../examples/phase06/Rough-Cut-12s.mp4) ở 640×360, 24 FPS, 288 frame và [bản 5 phút](../../examples/phase06/Rough-Cut-5m.mp4) ở 256×144, 24 FPS, 7.200 frame. [Cảnh 13 giây](../../examples/phase06/Trim-13s.mp4) dùng đúng 312 frame. Xuất [Shot Package ZIP](../../examples/phase06/Shot-Package.zip) có ảnh tham chiếu và [Video Assembly Manifest](../../examples/phase06/Video-Assembly-Manifest.json).
- Chạy thực bằng code cục bộ gồm nhập nguồn, FFmpeg, giải mã, resize, CFR, trim, khung ảnh, proxy, take, ghép MP4, ZIP, manifest, quản lý hàng đợi và backup. Mock có nhãn và lỗi giả lập có chủ đích. Cloud và inference Local ở NOT_IMPLEMENTED. Dự toán 0 USD phí API ở ba adapter ngoại tuyến.
- SQLite có 17 bảng. Bản sao [schema 4](../../data/backups/pre-v4-cbe99c80-c033-4f90-abe2-5e06c19d03fe.sqlite) khớp SHA-256. Trước thêm batch demo, đối chiếu từng hàng theo cột cũ ở cả 13 bảng và giữ nguyên 3 dự án. Integrity và FK đều đạt.

## Kiểm thử

Chạy tests/phase06.mjs và tests/phase06-media.mjs bằng Node 22.23.2, Chrome và KH_HOME tạm. Các ca A–F đạt. Ngữ cảnh bao gồm phụ thuộc, đồng thời, ưu tiên, chống trùng, tạo lại, phục hồi lease, retry polling và download, UNKNOWN, import nhiều tệp, chặn media lỗi, cache, so sánh take, khôi phục, trang thiếu khóa và responsive. Một lần thử riêng xác nhận SSE tự kết nối lại khi máy chủ tạm khởi động lại, không tải lại trang. Ca bổ sung kiểm tra ảnh thật, crossfade, fade, proxy, short WebM/Opus và xuất placeholder theo chọn. Toàn bộ bảy bộ Phase 01, 02, 03, 03.1, 04, 04.1 và 05 trả mã 0. [Kết quả kiểm thử](../../examples/phase06/tests.txt).

## Benchmark metadata

Ba lần cho mỗi mức. Median tính trên Windows, Chrome và Node 22.23.2. Thời gian nhận job bao gồm resume, đọc trạng thái đầu và pause. Heap là JavaScript sau GC. Các khoảng min và max có trong [metadata-benchmark.json](../../examples/phase06/metadata-benchmark.json).

| Shot | Plan và phụ thuộc ms | Tạo queue ms | Nhận job ms | SQLite đọc ms | UI ms | Heap MiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 10 | 15,44 | 53,64 | 44,84 | 0,13 | 315,07 | 2,25 |
| 50 | 37,18 | 78,06 | 26,48 | 0,24 | 339,67 | 2,79 |
| 100 | 96,69 | 130,30 | 40,37 | 0,38 | 444,66 | 3,21 |
| 500 | 315,81 | 430,44 | 91,48 | 1,37 | 1.162,02 | 7,28 |

## Benchmark xử lý thật

Một lượt stress ngoại tuyến với 50 shot 256×144 mất 73,89 giây để render, xác minh và tạo take. Rough Cut 7.200 frame mất 1,96 giây. Một lượt restart tới khi job hoàn thành mất 12,91 giây, gồm chờ lease, khởi động và xử lý. Các công việc kiểm thử có lúc chạy cùng máy. [Video benchmark](../../examples/phase06/video-benchmark.json) và [recovery benchmark](../../examples/phase06/recovery-benchmark.json).

## Lỗi đã xử lý và giới hạn

Sửa thời lượng dư do AAC, FPS mux khi trim, frame rate của đầu vào crossfade và trang Mobile bị chiếm chỗ bởi hộp thoại quyền. FFmpeg thăm dò và giải mã đếm frame vì máy chưa có FFprobe. Cảnh báo VFR là heuristic; đầu ra dùng CFR. Source video nguyên bản được giữ. Layout Canvas được giữ ở metadata và chưa được FFmpeg raster hóa đầy đủ. So sánh dùng hai player với điểm khởi phát chung, chưa khóa đồng hồ giữa hai video. ETA và giá Cloud chưa xác định. Tệp tạm do tắt đột ngột có thể cần rà soát. Snapshot nhẹ giữ phạm vi cũ, dùng full backup để di chuyển production.

Đề xuất Phase 07 tập trung kiểm tra chất lượng video và liên tục giữa khung hình bằng dữ liệu Local và bộ ca có nhãn. Mở rộng bước duyệt để đánh dấu lỗi kỹ thuật với chủ đích như fade, ảnh tĩnh hoặc nền đen. Dừng triển khai ở Phase 06.

# Phase 05 • Storyboard và kế hoạch cú máy • 14/12/2026

## Kết quả

- Đã khởi động lại [ứng dụng](http://127.0.0.1:4286/health) với schema 4 và FFmpeg. Live Text tắt. Không gọi AI thật, không yêu cầu khóa, không tải model.
- Bản sao [pre-v3](../../data/backups/pre-v3-013f5b74-5a09-40f0-8e81-d1ee4d1b7352.sqlite) khớp SHA-256. Ngay sau nâng cấp, so sánh từng hàng theo cột cũ của 12 bảng trùng khớp gồm 2 dự án, 15 phiên bản kịch bản, 7 bản ghi sử dụng. integrity_check OK, foreign_key_check không có lỗi.
- Sau đối chiếu, tạo riêng [Mẫu • Chuyến tàu cuối](http://127.0.0.1:4286/storyboard.html?id=89150bdd-6866-463e-bcf3-b7881299cc87) từ kịch bản #2. Bảng v11 APPROVED có 2 cảnh, 4 shot, 12 giây. Manifest contentReady true, providerReady null. Có 26 INFO, 4 WARNING, không có ERROR hay BLOCKING. Đây là phác thảo, một PNG dùng làm tham chiếu đã đối chiếu SHA-256.
- [Tệp mẫu](../../examples/phase05) gồm desktop, mobile, thiết kế, xem trước, phác thảo, JSON, manifest, CSV, PNG, PDF 1 trang A4 ngang và animatic 960×540, 24 FPS, 288 frame, 12 giây đã giải mã lại. Bộ thử tạo lại mẫu với ID tạm khi chạy lại. [Tài liệu](../user-guide/STORYBOARD.md).
- Chạy cục bộ gồm lập shot thủ công và tự động, chỉnh sửa, tự lưu, lịch sử, khóa, duyệt, so sánh kịch bản, kế thừa tài sản, bố cục Canvas, camera, prompt mẫu, kiểm tra metadata, dự toán, phát thử và xuất. Mock gồm gợi ý nhịp, tối ưu văn bản và minh họa ảnh. Chưa tích hợp Vision, dịch máy hay tạo ảnh và video thật.

## Kiểm thử

Windows, Node 22.23.2, Chrome 158.0.8127.108 và playwright-core qua biến PW. Chạy node tests/phase01.mjs rồi lần lượt phase02, phase03, phase031, phase04, phase04_1 và phase05 cùng đuôi .mjs. Harness dùng KH_HOME và cổng tạm. Cả 7 bộ trả mã 0. Phase 01 xác minh dự án, import, MP4, JSON, SRT. Các bộ tiếp theo lần lượt đạt 26, 15, 8, 22, 18 và 24 nhóm. Xem [nhật ký](../../examples/phase05/tests.txt).

Phase 05 thử đủ 5 dự án mẫu. Kịch bản 300 giây có 50 shot và 7.200 frame ở 24 FPS. Chỉnh một trong hai cảnh làm 25 shot OUTDATED. Thử hai tab, phục hồi ảnh, sao chép độc lập, thông báo thiếu khóa và chuyển nhóm text, image, vision. Sau tinh chỉnh CSS cuối, kiểm tra lại trang mẫu ở chiều rộng 320, 360, 390 px, không tràn ngang. Chưa thử thiết bị di động thật.

## Đo hiệu năng

node tests/benchmark05.mjs, một lần mỗi mức, 2 cảnh dài tổng 300 giây, 30 FPS, khung thay thế, Chrome headless. Tải đến khi thấy thẻ đầu. Sửa tên đến khi xác nhận lưu gồm 550 ms debounce. Heap JS sau thu gom rác, không gồm bộ nhớ tiến trình, ảnh hay GPU. Xuất tính từ nhấn tải manifest tới ghi xong tệp. [Số liệu](../../examples/phase05/benchmark.json).

| Shot | Tải ms | Sửa và lưu ms | Heap MiB | Xuất ms |
| ---: | ---: | ---: | ---: | ---: |
| 10 | 282 | 615 | 2,32 | 169 |
| 50 | 225 | 643 | 2,50 | 130 |
| 100 | 209 | 654 | 2,73 | 188 |
| 500 | 241 | 679 | 4,45 | 316 |

## Lỗi đã xử lý và giới hạn

Đã sửa đọc nhầm mã avc1 thành kích thước video, duyệt riêng shot, vị trí phục hồi, trạng thái undo, khóa bố cục và giữ bản nháp khi xung đột. Tách ghép PDF sang worker. Chưa đo nhiều ảnh lớn. Phân chia dựa quy tắc và cảnh báo lời dài, chưa tối ưu toàn cục. Dự toán dùng giá tự nhập. Animatic là ảnh tĩnh không tiếng. PDF raster. Manifest cần kho ảnh đi kèm. Chưa tự hợp nhất bản nháp giữa các tab.

Đã dừng ở Phase 05. Đề xuất Phase 06 đọc và kiểm tra manifest, đối chiếu khả năng provider, chạy hàng đợi clip local hoặc mock theo phụ thuộc, chống gửi trùng, hủy, tiếp tục và trim theo frame.

# Phase 04.1 • Quản lý API và quyền AI • 14/12/2026

## Đã hoàn thành

- [Quản lý API](http://127.0.0.1:4286/api-settings.html#overview) có 9 tab, mở độc lập dự án. [Tài liệu](../architecture/AI_ACCESS_CONTROL.md). Bảy nhóm dùng kiểm tra tập trung trên frontend và backend, phân loại trạng thái, thông báo đúng từng ký tự, không tự quay về MOCK hoặc tự gửi lại.
- Cấu hình RAM theo phiên trình duyệt và nhóm, chia sẻ tùy chọn cùng provider, khóa riêng ghi đè. Cloud chưa cấu hình là mặc định. Đã khởi động lại và mở trang Quản lý API. Máy chủ cổng 4286 báo schema 3, textProvider cloud, videoMode cloud, liveText disabled. Không gọi AI thật, không nạp tiền, không thay schema.
- Trên Chrome cổng 4286 đã bấm Gợi ý 3 ý tưởng khi chưa có khóa, kiểm tra đúng chuỗi lỗi và focus vào #text, quay lại trang dựng. Chỉ POST /list, /get và /access. Trước và sau đều 2 dự án, 15 bản kịch bản, 7 lượt sử dụng, không có asset, job hay revision thư viện mới. [Modal](../../examples/phase041/home-guard.png) · [Trang khóa](../../examples/phase041/settings.png) · [Mobile](../../examples/phase041/modal-mobile.png) · [Tab ảnh](../../examples/phase041/image-mobile.png).
- Hồi quy đã chạy từng tệp trên dữ liệu tạm với Node 22.23.2. Phase 01 đạt JSON, SRT, MP4. Phase 02 đạt 26/26, 03 đạt 15/15, 03.1 đạt 8/8, 04 đạt 22/22, tests/phase04_1.mjs đạt 18/18. Harness cũ chọn MOCK rõ ràng. Phase 03.1 chuyển kiểm tra ô mật khẩu sang trang mới. Hai bộ kiểm tra kết nối dùng mock HTTP loopback và khóa giả.
- Đã sửa timeout của test ngắn hơn timeout backend và cập nhật fixture chưa có cảnh dựng để tự soạn cảnh trước khi thử video. Bổ sung kiểm tra danh mục Local không gửi khóa. Không chạy script Live.

## Giới hạn và tiếp theo

- Chỉ có adapter Cloud văn bản từ Phase 03.1, chưa xác thực tài khoản thật. Kết nối thật tắt. Local chỉ kiểm tra danh mục dịch vụ tương thích khi cấu hình, chưa có adapter suy luận. Không giả lập kết nối thành công với model chưa tích hợp.
- Giữ ngữ cảnh bằng thẻ gốc còn mở, cần trình duyệt cho phép mở thẻ cấu hình. Đóng máy chủ xóa cấu hình phiên. Mobile kiểm tra bằng Chrome viewport 390 × 844.
- Chưa triển khai Phase 05. Khi được yêu cầu, tiếp tục Storyboard và Shot Planning theo ROADMAP.md và áp dụng cùng guard.

---

# Phase 04 • Thư viện tài sản • 14/12/2026

Hoàn thiện hệ thống trước khi chọn model thật. Từ Phase 04 đến hết Phase 12 không yêu cầu hoặc tìm API key, không kết nối AI thật, không bật Live, không nạp tiền, không tải model. Xử lý cục bộ những gì có thể. Mỗi tính năng AI mới phải có Mock Provider ghi nhãn rõ và interface trung lập cho cloud và local. Hoãn lựa chọn, benchmark và xác minh nhà cung cấp thật đến Phase 13.

## Đồng bộ giao diện Phase 04

Đã áp dụng nền #101113, thẻ #1a1b1f, nhấn vàng #ffca82 và logo trang dựng cho thư viện. Sửa hai nút trắng mất chữ, kiểm tra màu tự động, chụp lại 11 mục, chạy lại phase04.mjs đạt 22/22. Đã xem [desktop](../../examples/phase04/overview-1366.png) và [mobile](../../examples/phase04/overview-390.png) trên Chrome. Không thay đổi dữ liệu dự án trong lần sửa giao diện.

## Đã hoàn thành

- [Mở thư viện](http://127.0.0.1:4286/library.html). Ứng dụng đã khởi động lại. /health trả hasFF true, schema 3, provider và textProvider mock, liveText disabled, imageEnabled và videoAIEnabled false. Đã mở trong trình duyệt mặc định và kiểm tra chỉ đọc trên máy chủ chính bằng Chrome ở 1366 và 390 px.
- Migration 003 thêm library_versions, reference_images và project_snapshots.library_seq. Có 12 bảng ứng dụng. SHA-256 của data/backups/pre-v2-7fb2eae0-f940-4d29-9a88-ed8a0f64a058.sqlite khớp tệp kiểm tra. PRAGMA integrity_check trả ok và foreign_key_check rỗng. So sánh từng dòng và cột cũ của 10 bảng với bản sao cho kết quả giống nhau, gồm 2 dự án, 15 bản kịch bản và 7 lượt đã ghi.
- Quản lý 5 loại hồ sơ và tái sử dụng giữa dự án. Phân tích bản duyệt, duyệt đề xuất, ảnh thật trên filesystem, lịch sử, khóa, thiết lập riêng từng cảnh, kiểm tra metadata, Canvas xuất PNG và dựng prompt có nguồn. Năm dự án mẫu tạo theo yêu cầu, chỉ thử tạo trong kho tạm.
- MOCK chỉ minh họa bằng từ khóa và khung chữ Canvas. Không gửi ảnh ra ngoài, không sử dụng AI thật, không tải model. Bộ 03.1 thử trạng thái bằng máy chủ HTTP giả trong tiến trình bị giới hạn loopback.
- [Hướng dẫn](../user-guide/ASSET_MANAGEMENT.md) · [Nhân vật](../user-guide/CHARACTER_MANAGEMENT.md) · [Bối cảnh](../development/ENVIRONMENT_MANAGEMENT.md) · [Đạo cụ](../user-guide/PROP_MANAGEMENT.md) · [Phong cách](../user-guide/VISUAL_STYLE.md) · [Provider ảnh](IMAGE_PROVIDERS.md) · [Quy tắc](../architecture/CONSISTENCY_RULES.md) · [Ảnh chụp 11 module](../../examples/phase04/README.md).

## Kiểm thử và lỗi đã sửa

- Chạy từng tệp trong tests bằng Node 22.23.2 và PW như phần dưới. phase01.mjs đạt MP4, JSON, SRT, lưu và nhập. phase02.mjs đạt 26/26. phase03.mjs đạt 15/15. phase031.mjs đạt 8/8. phase04.mjs đạt 22/22 trên lần chạy cuối. Dùng KH_HOME riêng, không chạy live-openrouter.mjs.
- Đã cập nhật kỳ vọng schema ở hai bài hồi quy từ 2 lên 3. Tách tệp ảnh khỏi danh sách MP4 trong backup. Sửa nút điều hướng chồng chữ ở 390 px và thêm phép đo từng nút. Giới hạn bộ chọn canvas vào main. Kiểm thử đường dẫn từ Xưởng qua thao tác bấm tab và chọn cảnh thứ hai thay vì chỉ đổi hash.
- Ảnh chụp desktop 1366 × 940 và mobile 390 × 844 bằng Chrome giả lập viewport, không phải thiết bị di động vật lý. PNG Character Sheet dùng ảnh thử MOCK.

## Giới hạn và tiếp theo

- Đề xuất chưa duyệt chỉ nằm trong tab. Quan hệ và đồ vật suy đoán cần kiểm tra. Ghim phiên bản áp dụng cho thuộc tính, ảnh chọn riêng. Khóa bảo vệ metadata, chưa kiểm tra pixel, không bảo đảm prompt sửa tay giữ nguyên quy tắc. Trạng thái đạo cụ đổi đều được yêu cầu xem xét, chưa hiểu nguyên nhân trong cốt truyện.
- Đọc lịch sử và hash đồng bộ, chưa benchmark kho lớn. SQLite và file không cùng transaction, lỗi đĩa có thể để lại file mồ côi. Chưa có Vision, tạo ảnh thật hoặc giọng nói.
- Không còn tác vụ triển khai Phase 04 đang chạy. Đề xuất Phase 05 bắt đầu từ bản duyệt, kế thừa hồ sơ và trạng thái theo cảnh, lập danh sách shot có thời lượng và storyboard có thể chỉnh. Chưa triển khai Phase 05.

---

# Phase 03.1 • Đã kiểm thử ngoại tuyến ngày 14/12/2026

Đã khởi động lại máy chủ và mở [Cấu hình Test 01](http://127.0.0.1:4286/studio.html?id=8906421f-2498-4f87-9981-7c6009eb4dd9#settings). Health trả mock cho cả hai provider, liveText manual, ảnh và video AI tắt. Chưa bật Live trên ứng dụng chính, chưa dùng khóa thật, chưa phát sinh yêu cầu AI trả phí.

- Đã triển khai kết nối OpenRouter, kiểm tra quyền và model, khóa phiên RAM, thao tác đơn, xác nhận Live, hủy, kiểm tra schema, nhật ký token và chi phí. Đã cập nhật 8 prompt.
- Hồi quy đạt Phase 01 gồm JSON, SRT và MP4 12 giây 288 khung, Phase 02 đạt 26/26, Phase 03 đạt 15/15. Phase 03.1 đạt 8/8 nhóm với HTTP giả trên loopback và dữ liệu tách biệt. Chạy riêng tests/phase031.mjs bằng Node với PW như bên dưới.
- Đã kiểm tra [desktop 1366×940](../../examples/live/desktop.png) và [mobile 390×844](../../examples/live/mobile.png) trên Chrome, không tràn ngang. Đã đổi ID nút gây cuộn sai khi mở #settings.
- [Cách kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md), [bảo vệ khóa](../user-guide/AI_CONNECTION_MANAGEMENT.md), [bảy bài thử](LIVE_AI_TESTING.md) và [dữ liệu](../../examples/live/cases.json). Chưa chạy tests/live-openrouter.mjs. Không chạy script này cùng regression.
- Tiếp theo người dùng có thể thử riêng bài 01, kiểm tra chất lượng, request và chi phí trước khi quyết định tiếp tục. Cả 7 bài đều chưa có kết quả hoặc giá thực tế. Quyền tài khoản, khả năng chấp nhận schema và hóa đơn thật chưa được xác minh. Hạn mức cục bộ không bảo đảm chặn phí phía nhà cung cấp. Phase 04 chưa bắt đầu.

# Phase 03 • Hoàn thành ngoại tuyến ngày 14/12/2026

Đã khởi động lại Mo-ung-dung.cmd, mở trang chủ bằng Chrome và vào Xưởng biên kịch qua nút trên trang. http://127.0.0.1:4286/health báo hasFF=true, provider=mock, textProvider=mock, schema=2. Database chính integrity_check=ok, foreign_key_check rỗng. Đã kiểm tra SHA-256 bản sao trước migration trong data/backups. Không dùng API key, không gọi AI thật, không tạo ảnh hay video AI. FFmpeg chỉ chạy trên clip mẫu trong kiểm thử hồi quy.

## Kết quả kiểm thử cuối

Chạy các lệnh Phase 02 bên dưới, thêm & $node tests/phase03.mjs. Cả ba bộ thoát mã 0. Kiểm tra cú pháp tất cả module và so sánh docs/architecture/script-schemas.json với schema đang chạy đạt.

- Phase 01 đạt toàn bộ, gồm JSON/SRT, Chrome và FFmpeg 288 khung hình.
- Phase 02 đạt 26/26 nhóm. Chỉ nâng kỳ vọng user_version lên 2 và khóa cấu hình text thật trong harness.
- Phase 03 đạt 15/15 nhóm bên dưới. Các bộ tự tạo KH_HOME tạm. Mẫu có chủ đích trên thư viện chính là dự án riêng.

| # | Nội dung | Kết quả |
| --- | --- | --- |
| 1 | Backup v1, ép lỗi SQL để rollback rồi nâng lên v2, giữ chi phí video | Đạt |
| 2 | Quảng cáo sản phẩm 30 giây, chỉ lời dẫn | Đạt |
| 3 | Hài 45 giây, bốn vai | Đạt |
| 4 | Kinh dị 60 giây không lời | Đạt |
| 5 | Giáo dục 90 giây, đánh dấu kiểm chứng | Đạt |
| 6 | Phim ngắn tám phút, hơn 30 cảnh nội dung | Đạt |
| 7 | Khóa cảnh, xem trước, bảo vệ bản duyệt | Đạt |
| 8 | Sửa đoạn, từ chối và khôi phục | Đạt |
| 9 | Schema, ID, chồng lấn, khoảng trống, tổng thời gian, nhân vật, tốc độ đọc | Đạt |
| 10 | 10 tình huống lỗi provider, giữ nguyên bản hợp lệ | Đạt |
| 11 | Token, chi phí NULL, chống trùng, giới hạn lượt, retry, sửa và ngân sách | Đạt |
| 12 | Payload hai adapter và chặn gọi thật | Đạt |
| 13 | Trộn ý tưởng, biến thể, restart, nhận xét, backup và restore kèm lịch sử sử dụng | Đạt |
| 14 | Chrome chế độ nhanh, kịch bản có sẵn, autosave, reload, thao tác cảnh, desktop và mobile | Đạt |
| 15 | Chrome tiêu chuẩn, áp dụng sửa, duyệt, tự tạo nháp khi sửa tiếp | Đạt |

## Sản phẩm và lưu ý

- Dự án Tiếng rao cuối phố, ID ed244105-3f85-4d93-827d-6dea2ade1c4a, revision 13, APPROVED, 6 cảnh 60 giây. Tạo bằng 7 lượt mock kết hợp văn bản và biên tập thủ công của Codex. APPROVED chỉ là trạng thái của dự án mẫu. Chi phí mock 0. JSON tải qua Chrome khớp SQLite. Bản đọc và ảnh giao diện trong examples/.
- Đã sửa lỗi 404 khi URL chứa ID dự án, giữ các bước đã biên tập khi tiếp tục, khôi phục nhật ký sử dụng khi phục hồi bản sao và kiểm tra lại khóa trên server.
- Mock không kiểm chứng chất lượng biên kịch, ngôn ngữ, factual accuracy, chi phí hay độ trễ của model thật. Đánh giá mock cố định 80/100. Chống trùng theo ID và văn bản chuẩn hóa. Tốc độ đọc là ước lượng. Chi phí giữ chỗ do người dùng đặt. Xưởng dùng JSON riêng với trình dựng. Chưa có liên kết scene sang shot.
- Không còn hạng mục triển khai Phase 03 đang chạy. Đề xuất tiếp theo là thử riêng 1 lượt ý tưởng thật khi có phê duyệt, xem docs/archive/AI_PROVIDERS.md. Chưa bắt đầu Phase 04.

---

# Phase 02 hoàn thành ngày 14/12/2026

Đã khởi động lại bằng Mo-ung-dung.cmd. GET http://127.0.0.1:4286/health trả HTTP 200, hasFF=true, provider=mock, schema=1. Đã kiểm tra Node.js 22.23.2 và SQLite 3.51.3. Ứng dụng chạy trên thư mục chính. Mọi kiểm thử ghi dữ liệu trong KH_HOME tạm và Chrome tách riêng. Chưa đọc localStorage thật của người dùng. Migration chạy khi mở đúng hồ sơ trình duyệt trên địa chỉ cũ.

## Chạy lại kiểm thử hiện tại

Từ thư mục dự án, dùng PowerShell. Không cần dừng máy chủ chính. Bộ thử tự chọn cổng, sao chép demo vào thư mục tạm và không ghi output Phase 01.

~~~powershell
$node = "$env:LOCALAPPDATA\Author Software\nvm\installs\v22.23.2\node.exe"
$env:PW = Get-Content "$env:LOCALAPPDATA\ms-playwright\.links\*" | Where-Object { Test-Path $_ } | Select-Object -First 1
& $node tests/phase01.mjs
& $node tests/phase02.mjs
~~~

Cần Chrome và playwright-core (PW trỏ thư mục gói). Kiểm tra cú pháp app.mjs, ui.js, backend và tests đạt. Hai bộ thoát mã 0. Phase 01 điều chỉnh danh sách route nội bộ, đường dẫn tạm và chờ thao tác bất đồng bộ. Các bước giao diện desktop/mobile, JSON, SRT 3 câu, FFmpeg 12 giây 288 frame đúng thứ tự, tạo và chuyển dự án, lưu qua reload, nhập lại và từ chối JSON lỗi đều đạt. Ba phim cũ vẫn có SHA-256 như trước.

## Kết quả Phase 02

| # | Nội dung | Kết quả |
| --- | --- | --- |
| 1 | Migration v1, integrity_check và khóa ngoại | Đạt |
| 2 | Tạo, chi tiết, liệt kê, tìm Unicode, sửa, đổi tên, từ chối rev cũ | Đạt |
| 3 | Nhân bản và ID cảnh độc lập | Đạt |
| 4 | Lưu trữ, chặn sửa và phục hồi | Đạt |
| 5 | Xóa mềm, chặn sửa và phục hồi | Đạt |
| 6 | Validate và rollback khi ép lỗi ghi dự án thứ hai | Đạt |
| 7 | Sao lưu dữ liệu cũ, nhập lặp, giữ job ngoài và tách provider | Đạt |
| 8 | Gửi mock, chống trùng và polling lần đầu | Đạt |
| 9 | Dừng tiến trình, mở lại, hoàn tất job, một lần submit, chi phí 0 | Đạt |
| 10 | Chọn phiên bản cảnh, phục hồi kịch bản, giữ media, từ chối phiên bản khác dự án | Đạt |
| 11 | Mô phỏng SUBMITTING bị gián đoạn, UNKNOWN, đối soát rồi poll | Đạt |
| 12 | Snapshot sang dự án độc lập | Đạt |
| 13 | Phát hiện thiếu media và phục hồi đủ lịch sử từ backup | Đạt |
| 14 | Phục hồi ngoại tuyến vào thư mục mới chỉ từ gói media, không cần DB gốc | Đạt |
| 15 | Từ chối video và manifest đã bị sửa | Đạt |
| 16 | Sao lưu SQLite, đọc lại, đối chiếu số dự án và tính toàn vẹn | Đạt |
| 17 | Giới hạn đường dẫn, chặn chuỗi dạng khóa, kiểm tra FK sau restore | Đạt |
| 18 | Hai tab nhập bản cũ một lần và giữ nguyên khung-1 | Đạt |
| 19 | Autosave ý tưởng, nội dung cảnh và reload | Đạt |
| 20 | Xung đột hai tab, giữ nháp thành bản sao | Đạt |
| 21 | Chrome dựng mock, mở lịch sử, backup và phục hồi | Đạt |
| 22 | Reload trong khoảng debounce | Đạt |
| 23 | Sửa prompt, tự lưu và reload | Đạt |
| 24 | Lưu trữ, phục hồi, tìm kiếm trên giao diện | Đạt |
| 25 | Thay đổi khi request trước bị trì hoãn giữ nội dung mới nhất | Đạt |
| 26 | localStorage hỏng vẫn giữ nguyên, hiển thị cảnh báo | Đạt |

## Thay đổi, giới hạn và việc tiếp theo

- Khắc phục nguy cơ ghi đè giữa các tab bằng rev, lưu tuần tự và bản sao nháp. Giữ liên kết trường nhập sau autosave. Bảo vệ phiên bản đang dựng, không tự phát lại lệnh khi mất phản hồi. Bổ sung phục hồi ngoại tuyến để không phụ thuộc bảng snapshot gốc.
- Tác vụ mock sao chép clip demo, không gọi OpenRouter. Chưa kiểm chứng AI thật, chất lượng, chi phí thực hoặc dịch vụ từ xa. Chưa thử mất điện phần cứng. node:sqlite vẫn có cảnh báo thử nghiệm.
- Lịch sử ghi toàn bộ tài liệu, sao chép media đồng bộ có thể tốn dung lượng và làm chậm giao diện. Không có tự sao lưu định kỳ. Bản nháp chưa xác nhận có thể mất khi đóng hẳn trình duyệt. Snapshot nhẹ phụ thuộc media gốc. Xem docs/user-guide/BACKUP_RECOVERY.md.
- Không còn công việc Phase 02 đang chạy ngoài máy chủ. Phase 03 chưa triển khai. Đề xuất kiểm thử hợp đồng JSON kịch bản ngoại tuyến và thêm bước duyệt trước chia cảnh.

---

# Tiến độ ngày 14/12/2026

## Phase 01 đã hoàn thành

Đã đọc toàn bộ mã ban đầu gồm app.mjs, ui.js, index.html, Mo-ung-dung.cmd và hướng dẫn BAT-DAU.txt. Đã giải mã cả ba video mẫu. Thư mục chưa phải kho Git.

| Hạng mục thực chạy | Kết quả |
| --- | --- |
| Windows build 26200 | Node.js v22.23.2, FFmpeg 7.1 essentials, Chrome 158 |
| Khởi động | Chạy Mo-ung-dung.cmd với KHUNG_HINH_NO_BROWSER=1 để tự mở Chrome kiểm thử. GET http://127.0.0.1:4286/health trả HTTP 200 và {"hasFF":true}. Chưa thử Explorer tự mở trình duyệt mặc định |
| Giao diện | Chrome headless 1366×850 và 390×844, kiểm tra không tràn chiều ngang ở màn hình nhỏ. Ảnh trong output/phase01/desktop.png và mobile.png |
| Dự án | Tạo, tự soạn, sửa, tải lại, tạo bản 6 giây mỗi cảnh, chuyển về bản 4 giây và nhập JSON thành dự án riêng trong hồ sơ tạm |
| Xuất | output/phase01/kich-ban.json đọc lại được. phu-de.srt có ba câu tiếng Việt khớp các khoảng 0–4, 4–8, 8–12 giây |
| Ghép | output/dfd927a5-5ad6-4ee8-8bfd-64a49dad0742.mp4. H.264, 1280×720, 24 fps, đúng 12 giây, không tiếng. Chrome đọc được thời lượng. Toàn bộ 288 khung hình giải mã khớp ba clip theo thứ tự |
| Lặp lại | Ba MP4 cùng SHA-256 B9A522361B4FAA5C11A1DA191852459D607374DD11F503A44CA665D513535640. FFprobe kiểm tra bản 7f46dda3-8d33-4aa7-8a92-c5f76f6a59c3.mp4. Giữ cả ba tệp |
| Kiểm thử | node --check cho app.mjs và ui.js đạt. Bộ kiểm thử cuối không ghi nhận lỗi trang hoặc yêu cầu ngoài phạm vi GET nội bộ và POST /join |

## Lỗi đã xử lý

- NVM có Node nhưng chưa đặt mặc định. Launcher cũ chỉ kiểm tra sự tồn tại của lệnh. Launcher mới chạy kiểm tra phiên bản và tìm bản phù hợp trong NVM nếu cần. Không thay đổi PATH hay cấu hình NVM toàn máy.
- FFmpeg không có trong PATH. Đã đối chiếu SHA-256 với RECORD của gói imageio_ffmpeg có sẵn trong môi trường MoneyPrinterTurbo và sao chép bản độc lập thành ffmpeg.exe tại gốc dự án. FFprobe chỉ dùng để kiểm tra từ bản có sẵn trong @ffprobe-installer của máy.
- Tái hiện lỗi s.line?.trim is not a function khi nhập JSON chứa line dạng số. Đã kiểm tra kiểu dữ liệu trước khi thêm dự án, xử lý lời cũ khi xuất và kiểm thử trường hợp bị từ chối.
- CSS ghi đè thuộc tính hidden khiến nút dừng hiện dù đang rảnh. Đã sửa và thêm kiểm thử. Nới vùng chọn dự án và ô nhập khóa cho màn hình nhỏ.

## Cách chạy cũ của Phase 01 (đã thay thế, xem phía trên)

Nhấp đúp Mo-ung-dung.cmd và giữ cửa sổ mở. Nếu máy chủ đang chạy, dùng trực tiếp http://127.0.0.1:4286/. Dừng bằng Ctrl+C trong cửa sổ chạy máy chủ. Để kiểm thử tự động, mở PowerShell tại gốc dự án khi máy chủ đang chạy. Cần Chrome, playwright-core và ffmpeg.exe cục bộ. Ví dụ cho máy đã kiểm tra:

~~~powershell
$node = "$env:LOCALAPPDATA\Author Software\nvm\installs\v22.23.2\node.exe"
$env:PW = Get-Content "$env:LOCALAPPDATA\ms-playwright\.links\*" | Where-Object { Test-Path $_ } | Select-Object -First 1
& $node tests/phase01.mjs
~~~

PW là đường dẫn đến playwright-core đã cài trên máy, có thể trỏ trực tiếp đến gói đó. Mỗi lần chạy sinh một MP4 mới và cập nhật các tệp kiểm thử trong output/phase01. Không dùng thư mục này để lưu bản gốc của người dùng.

## Phạm vi và việc tiếp theo

- Đang thực hiện: không còn hạng mục mở của Phase 01. Phase 02 đã hoàn thành sau mốc này.
- Mẫu là hoạt hình có sẵn. Tài liệu ban đầu ghi từng thử API bằng dữ liệu mô phỏng trên Linux. Chưa chạy lại mô phỏng trong đợt Windows này. Không nhập khóa, không gọi OpenRouter, chưa xác minh GPT hoặc Veo thực tế.
- Chưa có storyboard ảnh độc lập, hồ sơ nhân vật và môi trường, kiểm tra liên tục tự động, lồng tiếng hoặc trộn âm. SRT hiện là tệp rời.
- Đề xuất tại cuối Phase 01 từng ưu tiên phiên bản dữ liệu, phục hồi localStorage bị lỗi hoặc hết dung lượng và phát hiện clip thiếu. Hiện JSON không chứa dữ liệu video. Cần sao lưu cả demo và output. Chưa kiểm tra ghép các clip khác thông số hoặc có âm thanh.
