# Quy tắc làm việc với Khung Hình

- Đọc PROJECT_CONTEXT.md, ROADMAP.md và PROGRESS.md trước khi sửa. Kiểm tra lại hiện trạng mã và môi trường. Ưu tiên yêu cầu mới nhất của người dùng.
- Giao tiếp bằng tiếng Việt. Kiểm chứng giả định, phản biện bằng dữ kiện và hỏi khi thiếu thông tin quyết định. Phân biệt điều đã quan sát, suy luận và đề xuất.
- Làm theo từng phase. Giữ tính tương thích với dự án đã lưu và các chức năng đang chạy. Tránh viết lại kiến trúc khi sửa lỗi cục bộ.
- Không gắn cứng nhân vật, thể loại hoặc phong cách vào logic chung. Giữ ví dụ riêng trong dữ liệu mẫu.
- Không xóa hay ghi đè dữ liệu người dùng. Dùng hồ sơ trình duyệt tạm và tệp riêng khi kiểm thử. Bảo vệ demo, output và localStorage. Khi thay đổi định dạng cần có cách đọc dữ liệu cũ và phương án khôi phục.
- Mặc định kiểm thử ngoại tuyến. Trong Phase 01 không hỏi khóa, không gọi AI trả phí. Các phase sau chỉ chạy có phí khi được cho phép rõ ràng. Không đưa khóa vào mã, log, JSON, ảnh chụp hay tài liệu. Không tự gửi lại tác vụ có thể đã tính phí.
- Giữ máy chủ trên loopback, kiểm tra nguồn yêu cầu và giới hạn đường dẫn media. Dùng đối số tách biệt khi gọi FFmpeg.
- Kiểm tra cú pháp và chạy lại luồng liên quan sau khi sửa. Xem cách chạy trong PROGRESS.md. Ghi rõ dữ liệu đầu vào, kết quả, lỗi còn lại và giới hạn kiểm chứng. Không dùng demo để kết luận về chất lượng AI.
- Cập nhật PROGRESS.md sau mỗi đợt làm việc, cập nhật bối cảnh và lộ trình nếu thay đổi. Không đưa binary công cụ, dữ liệu riêng hay phim thử vào Git.
- Sau khi hoàn tất công việc và kiểm thử đạt, mặc định commit thay đổi thuộc phạm vi công việc và push lên GitHub. Dùng `origin/main` khi làm trên `main`, hoặc đẩy nhánh làm việc lên nhánh cùng tên. Trước khi push, rà soát khóa, dữ liệu riêng và tệp kiểm thử. Chỉ push theo fast-forward và xác minh nhánh đích sau khi push. Ưu tiên chỉ dẫn của người dùng nếu một lượt làm việc cần giữ thay đổi ở local.

## Phase 02
- Đọc docs/ARCHITECTURE.md, docs/DATABASE.md, docs/API.md và docs/BACKUP_RECOVERY.md khi thay đổi lưu trữ hoặc API.
- Chạy tests/phase01.mjs và tests/phase02.mjs bằng Node có node:sqlite và backup. Hai bộ tự tạo KH_HOME và port tạm. Không trỏ kiểm thử vào data hoặc storage của người dùng.
- Giữ KH_PROVIDER mặc định mock. Không dùng khóa thật. Giữ token chống gửi trùng, trạng thái UNKNOWN và điều kiện rev khi thay đổi dự án.
- Thêm migration tuần tự và kiểm tra mở lại database. Không sửa dữ liệu Phase 01, không xóa media cũ khi thay phiên bản.

## Phase 03
- Chạy cả tests/phase01.mjs, tests/phase02.mjs và tests/phase03.mjs. Máy chủ thử phải giữ KH_PROVIDER=mock, KH_TEXT_LIVE=0. Không sử dụng khóa thật hoặc gọi AI trả phí khi chưa được phép.
- Đọc docs/SCRIPT_WORKFLOW.md, SCRIPT_SCHEMA.md, AI_PROVIDERS.md, PROMPT_MANAGEMENT.md và COST_MANAGEMENT.md trong docs khi thay đổi xưởng.
- Tách cảnh nội dung trong studio.script.scenes khỏi shots của trình dựng. Giữ nguyên bản duyệt, khóa cảnh và kiểm tra JSON trước khi commit. Nếu đổi schema, xuất lại docs/script-schemas.json.
- Tôn trọng giới hạn lượt, ngân sách, token chống trùng và trạng thái UNKNOWN. Không coi điểm mock, token mô phỏng hoặc đầu ra mẫu là số liệu provider thật. Không tự triển khai Phase 04.

## Phase 03.1
- Xem docs/OPENROUTER_SETUP.md, docs/API_KEY_MANAGEMENT.md và docs/LIVE_AI_TESTING.md. Không tìm khóa, không yêu cầu khóa trong chat, không tự bật Live, không tạo ảnh hoặc video AI.
- Chạy thêm tests/phase031.mjs bằng HTTP giả trên loopback. KH_TEXT_LIVE=0 khóa kết nối ở ba bộ cũ. Bộ 03.1 dùng tiến trình riêng có chặn toàn bộ fetch của adapter, chỉ gửi tới máy chủ giả.
- Không dùng wildcard để chạy test. tests/live-openrouter.mjs là script thủ công riêng có thể tốn tiền, không chạy cùng regression. Không lưu request header, khóa hay body thô của provider. Không tự đổi model hoặc lặp lệnh thật.

## Chiến lược Phase 04–13 thay thế hướng dẫn thử Live trước đây

Hoàn thiện hệ thống trước khi chọn model thật. Từ Phase 04 đến hết Phase 12 không yêu cầu hoặc tìm API key, không kết nối AI thật, không bật Live, không nạp tiền, không tải model. Xử lý cục bộ những gì có thể. Mỗi tính năng AI mới phải có Mock Provider ghi nhãn rõ và interface trung lập cho cloud và local. Hoãn lựa chọn, benchmark và xác minh nhà cung cấp thật đến Phase 13.

- Đọc docs/ASSET_MANAGEMENT.md, docs/CONSISTENCY_RULES.md và docs/IMAGE_PROVIDERS.md. Chạy thêm tests/phase04.mjs trên KH_HOME tạm. Không thử ghi trong kho thật.
- Tôn trọng cả rev và seq. Chỉ liên kết bản duyệt, giữ file cũ bất biến. Không triển khai phase tiếp theo khi chưa được yêu cầu.

## Phase 04.1 và các phase tiếp theo

- Đọc docs/AI_ACCESS_CONTROL.md. Dùng shared/ai-contract.mjs, allow trong frontend/common/ai-ui.js và guard trong backend/access.mjs cho mọi tác vụ AI. Không viết cơ chế kiểm tra khóa riêng. Guard backend phải chạy trước mọi thay đổi dữ liệu, ghi chi phí hay gọi provider. Không tin trạng thái frontend.
- Cấu hình Cloud chưa cấp quyền là mặc định. Không tự thay bằng mock. Chỉ dùng Mock khi người dùng chọn kiểm thử hoặc harness chủ động cấu hình. Giữ thao tác thủ công cục bộ, không yêu cầu API. Không ẩn nút vì thiếu khóa.
- Dùng thông báo tập trung đúng từng ký tự, phân biệt quota và tần suất. Giữ bản nháp khi mở cấu hình, không tự retry. Không ghi header hoặc lỗi thô chứa khóa. Chạy thêm tests/phase04_1.mjs bằng HTTP giả. Không chạy Live hoặc tự chuyển sang Phase 05.

## Phase 05
- Giữ đường đi Script → Scene → Shot → Asset → Prompt → Storyboard Approval → Production Manifest. Xem docs/STORYBOARD.md và docs/PRODUCTION_MANIFEST.md trước khi sửa.
- Giữ version kịch bản, thuộc tính khóa và bản đã duyệt. Không gửi manifest hay ảnh ra ngoài. Chạy node tests/phase05.mjs và node tests/benchmark05.mjs trên KH_HOME tạm do harness cấp. Các tệp mẫu trong examples/phase05 được tạo lại khi chạy.
- Chỉ dùng mock khi người dùng chọn. contentReady không cấp quyền gọi nhà cung cấp.

## Phase 06
- Kiểm tra Production Manifest từ bản duyệt trong cùng dự án. Giữ snapshot batch, lease và token chống trùng khi sửa scheduler. Phân biệt UNKNOWN và FAILED.
- Dùng tests/phase06.mjs, tests/phase06-media.mjs và tests/benchmark06.mjs với harness tạm. Giữ Live tắt. Phân biệt số frame giải mã và thời lượng container.
- Cập nhật tài liệu Sản xuất video khi đổi trạng thái job, định dạng lưu trữ hoặc hợp đồng bàn giao.

## Phase 07
- Giữ nguồn video và take cũ khi sửa. Thao tác Local, metadata, người duyệt và Mock Vision có nguồn riêng. Không cộng Mock vào điểm QC.
- Dùng tests/phase07.mjs và tests/benchmark07.mjs trên kho tạm. Giữ nhãn gốc khi đánh giá detector và ghi rõ bộ mẫu nhỏ, mode, ngưỡng, false positive và false negative.
- Dùng lease và kiểm tra hash media trước kết luận. Giữ backup evidence do người duyệt chọn. Đọc docs/QUALITY_CONTROL.md và docs/QUALITY_REVIEW.md.

## Phase 07.1 và 08
- Đọc docs/REFACTOR_071.md và docs/TIMELINE_EDITOR.md. Giữ entrypoint, route cũ, Origin/Host và allowlist đường dẫn. Startup, HTTP, SSE và hàng đợi có trách nhiệm riêng.
- Timeline dùng frame nguyên, nguồn bất biến, revision/409 và token theo job. Đối chiếu QC khi xuất; xác nhận bản nháp không đổi quyền duyệt. Mọi chỉnh sửa video dùng tham chiếu hoặc tệp đầu ra mới.
- Chạy node tests/regression.mjs, node tests/phase08.mjs và node tests/phase08-resilience.mjs với kho tạm. Giữ KH_TEXT_LIVE=0 khi chạy ứng dụng. Không chạy kiểm thử Live ngoài harness giả lập.



## Phase 09
- Đọc docs/AUDIO_WORKSPACE.md và docs/TIMELINE_HANDOFF.md. Dùng cùng revision và hàng đợi của Timeline, giữ tệp gốc, take đã khóa, ngôn ngữ, nguồn và trạng thái QC.
- Giữ FPS phân số dạng tử/mẫu. Quy đổi từ mốc frame tuyệt đối ra mẫu 48 kHz, kiểm WAV riêng và đo lại MP4 giải mã. Không lưu PCM hoặc bí mật trong document.
- Chạy tests/phase09.mjs trên kho tạm. Kiểm micro bằng thiết bị giả lập và kiểm quyền AI qua Phase 04.1. Giữ Live tắt, chi phí bằng không.




## Phase 09.1
- Đọc docs/PRODUCTION_READINESS.md, docs/ENVIRONMENT_SETUP.md, docs/POSTGRESQL_SETUP.md và docs/DATABASE_MIGRATION.md.
- SQLite schema 7 giữ nguyên. Mỗi cập nhật PostgreSQL dùng migration mới, thứ tự rõ và checksum. Kiểm thử trên database loopback tạm và giữ bản sao nguồn. Không gán chủ sở hữu khi nhập dữ liệu cũ.
- Cấu hình production chỉ phục vụ probe trong phase này. Giữ Live tắt, giữ khóa ngoài Git, log, artefact và trình duyệt. Không push hoặc deploy trong Phase 09.1.

## Phase 09.2 và các phase tiếp theo

- Khung Hình là công cụ sản xuất video cá nhân và portfolio Backend Developer. Một source, hai mode do server chọn, Local đầy đủ trên loopback và Demo công khai với bản nháp trong trình duyệt.
- Không tiếp tục thiết kế đăng ký, đăng nhập, JWT/OAuth, ownership theo tài khoản, phân quyền tài khoản, SaaS, thanh toán hoặc multi-tenant khi chưa được yêu cầu. Giữ migration Phase 09.1 đã áp dụng. Bảo toàn dữ liệu người dùng.
- Demo mặc định từ chối route. Kiểm allowlist HTTP, tài nguyên công khai, Range, giới hạn đầu vào, rate limit và cô lập mode. Chỉ dùng mẫu được phép chia sẻ, ghi nhãn Mock và không bắt buộc API key, Neon hay B2. Giữ Live tắt. Không push hoặc deploy trong Phase 09.2.
- Đo Docker 512 MiB / 0,1 CPU, chạy `tests/phase092.mjs`, giữ bằng chứng và lặp lại kiểm thử Phase 01–09.1.

## Phase 11

- Đọc docs/PIPELINE_ARCHITECTURE.md, docs/PIPELINE_STATE_MACHINE.md và docs/PIPELINE_RECOVERY.md trước khi đổi bộ điều phối. Giữ token job, lease, revision và ràng buộc duyệt của module con.
- Chạy tests/phase11.mjs với kho tạm và giữ Live tắt. Kiểm tra artifact bằng SHA-256 và giải mã FFmpeg. Ghi rõ số shot, frame, cấu hình, giới hạn Mock và những tiêu chí chưa kiểm chứng.
- Bản sao toàn kho giữ nguyên run ID. Bản dựng mới và gói bàn giao dùng đường dẫn mới, giữ media và quyết định duyệt cũ.

## Phase 11.11

- Kiểm tra nguồn đầu vào phải cùng dự án. Ghim revision trước khi lấy việc và giữ dữ liệu gốc khi lập Timeline. Dùng kiểm tra preflight và luồng hiện có cho các tệp nhập.
- Chỉ dùng thời gian xử lý đã đo để dự đoán ETA. Giữ lease hợp lệ khi công bố media, không tính thời gian chờ duyệt làm dữ liệu huấn luyện ETA.
- Chạy các bộ phase1111, kiểm tải trên kho tạm và phân biệt số đo metadata, media cục bộ, Docker giới hạn và Render hiện hành. Giữ Live tắt.

## Phase 12

- Đọc [Design System](docs/DESIGN_SYSTEM.md), [kiến trúc giao diện](docs/UI_ARCHITECTURE.md), [luồng sử dụng](docs/USER_FLOWS.md) và [nghiệm thu](docs/PHASE12_TESTING.md). Dùng HTML, CSS và module JavaScript hiện hành.
- Giữ route, revision, dữ liệu nhập và trạng thái duyệt. Điều hướng mới của Portfolio cần giữ tiền tố phiên. Mọi thao tác AI tiếp tục đi qua Phase 04.1. Giữ Live tắt.
- Chụp và xem ảnh thật trên dự án thử. Giữ bằng chứng dưới output/phase12, chạy hồi quy cùng bài thử Phase 12 và ghi rõ giới hạn. Giữ media mẫu công khai trong allowlist theo tên tệp.

## Phase 13.1

- Đọc [kiến trúc provider](docs/AI_PROVIDER_ARCHITECTURE.md), [registry](docs/MODEL_REGISTRY.md), [kiểm soát ngân sách](docs/BUDGET_CONTROL.md) và [đối soát](docs/BILLING_RECONCILIATION.md) trước khi đổi quyền, định tuyến hoặc chi phí.
- Giữ Live tắt, dùng catalog đóng gói, Mock hoặc HTTP giả trên loopback. Chỉ thực hiện tích hợp, thử tài khoản hoặc tải model thật ở phase được yêu cầu riêng.
- Ghim model, chế độ, phiên bản giá và token trước khi giữ ngân sách. Không đổi provider hay gửi lại khi trạng thái chưa xác định. Giữ chức năng AI qua quyền Phase 04.1 và giữ trạng thái duyệt.
- Chạy `node tests/phase131.mjs`, hồi quy và bài kiểm tra cách ly Portfolio. Kiểm PostgreSQL bằng database tạm riêng nếu có Docker. Giữ ảnh, media thử, SQLite và bản sao ngoài Git.

## Phase 13.2

- Đọc [kiến trúc Text AI](docs/TEXT_AI_ARCHITECTURE.md), [hợp đồng provider](docs/TEXT_PROVIDER_INTEGRATION.md), [kiểm soát chi phí](docs/TEXT_AI_COST_MANAGEMENT.md) và [kiểm thử](docs/PHASE13_2_TESTING.md).
- Mặc định Live tắt. Chỉ launcher Local riêng cho phép người dùng kiểm tra kết nối và tự xác nhận bật Live. Khóa chỉ nằm trong RAM theo phiên. Demo và Portfolio không được lưu khóa hoặc gọi Cloud.
- Mỗi yêu cầu Cloud cần quyền Phase 04.1, model có giá, ngân sách theo Ledger, xem trước dữ liệu và xác nhận gắn với revision. Tách lỗi nội dung khỏi phí thực, giữ UNKNOWN và không tự gửi lại.
- Hồi quy bằng `node tests/phase132.mjs` với HTTP giả trên loopback. Không chạy bài Live thủ công bằng tài khoản hoặc khóa thật khi chưa có yêu cầu riêng.

## Phase 13.3

- Xem [kết nối và kho Windows](docs/AI_CONNECTION_MANAGEMENT.md) và [kiểm thử](docs/PHASE13_3_TESTING.md). Dùng `Mo-ung-dung.cmd` cho Local. Cloud tắt theo phiên lúc khởi động. Phân biệt kiểm tra kết nối, bật Live và xác nhận từng dự toán.
- Mặc định RAM. Chỉ ghi nhớ hoặc mở khóa DPAPI khi người dùng chọn rõ. Giữ kho ngoài dữ liệu dự án. Mọi thử nghiệm dùng khóa giả trong TEMP, HTTP giả và cổng riêng. Không gọi adapter thật hay chạy script Live.
- Chạy thêm `node tests/phase1321.mjs`, `node tests/phase133.mjs`, `node tests/phase11.mjs --media133` theo phạm vi. Bảo toàn bản duyệt, transaction, chống trùng, UNKNOWN và cách ly Portfolio.

## Phase 13.4

- Phạm vi Local hiện hành thay thế các hướng dẫn cũ về OpenRouter, kiểm thử Live, catalog, giọng AI và các xưởng riêng. Đọc [luồng sử dụng](docs/USER_FLOWS.md), [kết nối](docs/AI_CONNECTION_MANAGEMENT.md), [hợp đồng và giá](docs/MEDIA_AI_INTEGRATION_PLAN.md) và [kiểm thử](docs/PHASE13_4_TESTING.md).
- Giữ ba mục Dự án, Tạo video, Cài đặt và bốn bước. Chỉ OpenAI trực tiếp cho văn bản, ảnh và Google Veo cho video. Không khôi phục provider đã gỡ qua routing, adapter, dự toán hay hướng dẫn cũ. Bảo toàn lịch sử, media, phiếu đối soát và khóa đã ghi nhớ.
- Giọng đọc nhập ngoài. Giữ trọn lời, không tự đặt mua clip. Lời đọc và CapCut độc lập với render. MP4 phải qua worker và kiểm tra đầu ra. Giữ Portfolio và Demo cách ly khỏi mọi quyền Cloud.
- Bổ sung `node tests/phase134.mjs`, `node tests/phase134-large.mjs`, `node tests/phase134-browser.mjs`, `node tests/phase134-cloud.mjs` trên kho tạm. Dùng HTTP giả và chặn đầu ra mạng của adapter. Không chạy script Live hoặc dùng tài khoản thật nếu chưa được yêu cầu riêng.
