> Lưu trữ đến Phase 13.4. Xem [bối cảnh hiện tại](../../PROJECT_CONTEXT.md) và [tiến độ](../../PROGRESS.md).

# Khung Hình

## Phạm vi hiện hành · Phase 13.4

Local trên Windows mở **Dự án → Tạo video**. Điều hướng thứ ba là **Cài đặt**. Giao diện tập trung tại `frontend/local/pipeline/workspace.js` và `story.js`. Các trang công cụ trước đây vẫn phục vụ Portfolio và kiểm thử Mock. Các mô tả theo phase bên dưới là lịch sử, không dùng để khôi phục nhà cung cấp hoặc luồng đã gỡ.

Lưu bốn bước trong `scripts.doc.story` theo revision dự án. Kịch bản, ảnh duyệt và từng bản clip có tham chiếu riêng. Không đổi SQLite 10 hoặc PostgreSQL 006. Dự án cũ được đọc trước khi sửa. Giọng thu ngoài, nhạc, SRT/VTT và tùy chọn giữ tiếng gốc dùng Timeline. CapCut tải độc lập. MP4 đi qua worker và xác minh. Xem [luồng sử dụng](../user-guide/USER_FLOWS.md) và [kết quả](../development/PHASE13_4_TESTING.md).

Chỉ dùng OpenAI trực tiếp cho văn bản và ảnh, Google Veo cho video. Tắt Cloud và Live khi mở. Yêu cầu phải qua kiểm tra quyền, xác nhận, Ledger và chống trùng. Chưa nghiệm thu thật, Veo chặn tạo nếu chưa xác nhận giá và hạn ngạch. Không cần API để dùng tư liệu sẵn có. [Kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md) · [Hợp đồng](../architecture/MEDIA_AI_INTEGRATION_PLAN.md).

## Mục tiêu

Tạo video nhiều thể loại từ ý tưởng người dùng hoặc đề xuất AI. Người dùng có thể duyệt kịch bản, hồ sơ nhân vật và bối cảnh, storyboard, prompt hình ảnh và chuyển động, rồi sửa và dựng lại từng cảnh. Đích cuối là phim có kiểm tra liên tục giữa các cảnh, âm thanh, lồng tiếng và phụ đề.

Mã giao diện nằm trong `frontend/local/`, `frontend/demo/` và `frontend/common/`. Các module nghiệp vụ dùng được từ trình duyệt và Node.js nằm trong `shared/`. Xem [bản đồ thư mục](../../README.md#kiến-trúc).


## Hiện trạng sau Phase 02

Ứng dụng Windows tại http://127.0.0.1:4286/ dùng Node.js 22.23.2, node:sqlite và FFmpeg 7.1. Chạy Mo-ung-dung.cmd. Không cần npm để dùng ứng dụng. Kiểm thử tự động dùng Chrome và playwright-core.

- Giao diện HTML/CSS/JavaScript thuần, backend Node HTTP chia module. SQLite trong data/khung.sqlite lưu thư viện dùng chung trên máy. localStorage khung-1 chỉ đọc để chuyển dữ liệu. Bản nháp tạm theo tab trong sessionStorage.
- Dự án có UUID, trạng thái, thời gian, revision và các phiên bản kịch bản, cảnh. Cấu hình 1–30 cảnh, 4/6/8 giây, 9:16 hoặc 16:9, âm thanh tùy chọn. Sửa cấu hình sau khi có cảnh tạo bản mới. JSON lưu một dự án hiện hành, đường dẫn và mã ngoài tương thích Phase 01. SRT lấy lời theo khoảng thời gian của cảnh.
- storage/UUID gồm scripts, scenes, images, references, videos, audio, subtitles, exports, backups. Hiện ghi video, xuất phim và backup vào kho, lưu nội dung kịch bản/cảnh trong SQLite. Các thư mục còn lại dự phòng. Vẫn đọc demo/ và output/ cũ.
- Mặc định mô phỏng dựng bằng clip mẫu. Không sử dụng API trả phí trong Phase 02. Code OpenRouter GPT-4o mini và Veo 3.1 Lite được giữ riêng, chưa kiểm chứng thực tế. Chưa có storyboard ảnh, kiểm tra đồng nhất tự động, giọng đọc hoặc trộn âm.
- Xem docs/architecture/ARCHITECTURE.md về module và giới hạn, docs/architecture/DATABASE.md về ERD, docs/architecture/API.md về hợp đồng HTTP, docs/user-guide/BACKUP_RECOVERY.md về bảo vệ dữ liệu. PROGRESS.md ghi bằng chứng kiểm thử.

## Phase 03 • Xưởng biên kịch

Từ trang chủ, chọn dự án đang làm và mở Xưởng biên kịch. studio.html, studio.js và studio.css là giao diện riêng dùng cùng SQLite và rev. Cảnh nội dung có ID và độ dài độc lập với các clip. Không tạo hoặc đổi video khi sửa văn bản. Bản duyệt giữ trong lịch sử. Mẫu Tiếng rao cuối phố nằm ở examples/ và trong thư viện cục bộ.

Schema SQLite v2, scripts.doc.studio lưu yêu cầu sáng tạo, ý tưởng, dàn ý, kịch bản, đánh giá, khóa, cấu hình và kết quả từng bước. usage_logs lưu cả tác vụ video cũ lẫn lượt văn bản. Có sao lưu trước khi nâng cấp từ v1. Dùng Node.js 22.23.2 đã kiểm chứng.

Mặc định MockTextProvider. OpenAITextProvider và OpenRouterTextProvider được triển khai theo tài liệu, chỉ thử payload và chặn gọi thật. Không có ảnh, video AI mới hoặc hồ sơ nhân vật Phase 04. Đọc docs/user-guide/SCRIPT_WORKFLOW.md, SCRIPT_SCHEMA.md, AI_PROVIDERS.md, PROMPT_MANAGEMENT.md, COST_MANAGEMENT.md trước thay đổi tiếp theo.

## Phase 03.1 • Kết nối văn bản

Xưởng → Cấu hình → Kết nối AI văn bản. OpenRouter là lựa chọn ưu tiên, model openai/gpt-4.1-mini. Chế độ mặc định vẫn là mock. Không tự bật Live hoặc khôi phục khóa sau restart. Chỉ lưu khóa trong bộ nhớ backend theo dự án và phiên. Không cần .env. Mọi yêu cầu tạo nội dung thật cần xác nhận. Video AI bị tắt.

Đọc docs/user-guide/AI_CONNECTION_MANAGEMENT.md, docs/user-guide/AI_CONNECTION_MANAGEMENT.md, docs/archive/LIVE_AI_TESTING.md và docs/archive/COST_MANAGEMENT.md. Thư mục examples/live/ có dữ liệu thử. Chưa có kết quả AI thật. Quyết định tiếp theo được cập nhật bên dưới.

## Phase 04 • Thư viện tài sản

Hoàn thiện hệ thống trước khi chọn model thật. Từ Phase 04 đến hết Phase 12 không yêu cầu hoặc tìm API key, không kết nối AI thật, không bật Live, không nạp tiền, không tải model. Xử lý cục bộ những gì có thể. Mỗi tính năng AI mới phải có Mock Provider ghi nhãn rõ và interface trung lập cho cloud và local. Hoãn lựa chọn, benchmark và xác minh nhà cung cấp thật đến Phase 13.

SQLite v3 thêm lịch sử hồ sơ và metadata ảnh. library.html dùng library.js và creative.mjs với POST /library, /sample và GET /reference. Hồ sơ có kiểu, khóa, phiên bản, prompt và liên kết tới cảnh trong bản đã duyệt. Xử lý bằng JavaScript, FFmpeg và Canvas. Dữ liệu mẫu tạo theo yêu cầu. Mặc định kết nối văn bản thật đã tắt. Tài liệu bắt đầu ở [Quản lý tài sản](../user-guide/ASSET_MANAGEMENT.md).


## Phase 04.1 • Cấu hình và quyền AI

[Quản lý API](http://127.0.0.1:4286/api-settings.html) độc lập dự án. Phiên mới chọn Cloud chưa cấp quyền, máy chủ tắt Live. Cấu hình trong RAM theo trình duyệt và nhóm, dùng chung khóa trong cùng provider khi người dùng chọn. Chỉ bật MOCK qua lựa chọn kiểm thử. Điều này thay thế cách mặc định mô phỏng của Phase 03.1 và Phase 04. Không thay đổi SQLite v3. Đọc [quy tắc truy cập](../architecture/AI_ACCESS_CONTROL.md).

## Phase 05 • Schema 4

Trang storyboard.html dùng JavaScript module, Canvas, Web Worker và FFmpeg cục bộ. Đọc [hướng dẫn](../user-guide/STORYBOARD.md). SQLite lưu mỗi lần chỉnh sửa thành một phiên bản nén. Kịch bản, thư viện và ảnh dùng lại các bảng hiện có. Đầu ra cho giai đoạn kế là [manifest 1.0](../architecture/PRODUCTION_MANIFEST.md). AI Director và tối ưu prompt mới có mô phỏng. Vision và tạo clip thật chưa tích hợp.

## Phase 06 • Schema 5

Video Production nhận manifest đã duyệt, tạo snapshot và chạy job trong SQLite. Local FFmpeg, Manual Import và Mock tạo được MP4 đã kiểm tra, phiên bản take, bản trim và Rough Cut. Giao diện cập nhật hàng đợi bằng SSE và polling. FFmpeg giữ nguồn, sinh phụ phẩm trong storage/project/production. Cloud và model inference local đang ở trạng thái NOT_IMPLEMENTED. Xem [quy trình sản xuất](../architecture/VIDEO_GENERATION.md).

## Phase 07 • Schema 6

Trang quality.html phân tích take/clip bằng FFmpeg, so metadata và pixel, lưu issue và review, dùng SQLite lease với SSE. Có frame comparison, preset, điểm theo độ bao phủ, bản sửa Phase 06, PDF in từ trình duyệt và Quality Approval Manifest. Vision AI thật chưa có adapter. [Quy trình QC](../architecture/QUALITY_CONTROL.md).

## Phase 07.1 và 08 • Schema 7

App khởi động qua app.mjs. Backend HTTP có route, request và asset tách riêng; SSE dùng chung, worker có chuẩn lease và giới hạn chung. [Bản đồ tổ chức](REFACTOR_071.md).

Timeline Editor nạp take và trạng thái kiểm tra, giữ revision riêng, nhiều track video/ảnh/tiếng/chữ, trim theo frame, dissolve, marker và lịch sử. Xuất MP4 cục bộ bằng hàng đợi FFmpeg và xác minh lại media. Không thay source, storyboard hay quyết định QC. [Hướng dẫn Timeline](../user-guide/TIMELINE_EDITOR.md).



## Phase 09 · Âm thanh, giọng đọc và phụ đề

Timeline Editor cung cấp trình ghi/nhập take, lồng tiếng bằng nguồn cục bộ, Windows Speech nếu có giọng phù hợp, trộn nhiều vai, waveform, SRT/WebVTT và WAV tổng/nhóm. FPS phân số và mốc mẫu 48 kHz dùng chung giữa preview và FFmpeg. Giữ SQLite schema 7, revision bất biến và QC do người dùng duyệt. Audio Mix Manifest v1 bàn giao revision, nguồn, checksum, clip/take, kết quả mix và phụ đề. Xem [Audio Workspace](../user-guide/AUDIO_WORKSPACE.md).

AI Cloud audio, nhạc và lip-sync kiểm tra quyền bằng Phase 04.1. Live giữ tắt. Mock sóng thử chọn riêng.




## Phase 09.1 · Chuẩn bị vận hành

Giữ Node HTTP và frontend tĩnh. Facade database có SQLite cho local và PostgreSQL thử qua Docker. Schema PostgreSQL giữ dữ liệu Phase 01–09 và thêm cấu trúc owner nullable, registry migration và registry nhập dữ liệu. Cấu hình tập trung qua môi trường. Image Linux đóng gói Node, FFmpeg, FFprobe và font. Profile production chỉ kiểm tra health/readiness đến khi có xác thực, phân quyền và luồng media bền vững. Xem [Audit](PRODUCTION_READINESS.md) · [Deployment Plan](DEPLOYMENT_PLAN.md).

## Định hướng hiện hành từ Phase 09.2

Khung Hình có hai mục tiêu là sản xuất video cá nhân và trình diễn portfolio Backend Developer. Local Mode giữ editor và pipeline cục bộ. Demo Mode dùng nguồn mẫu công khai, mock văn bản, storyboard/Timeline dùng module chung, bản nháp và queue mô phỏng riêng trong trình duyệt. Một source, lựa chọn mode do cấu hình máy chủ quyết định. Render dự kiến chỉ chạy Demo. Neon và B2 là tùy chọn lưu trữ trong tương lai, nằm ngoài dependency của Demo hiện tại.

Portfolio chạy `APP_MODE=portfolio` và dùng lại giao diện Local. Xưởng chỉnh sửa ở `/` bắt đầu với dự án trống và yêu cầu API key cho tác vụ AI. Bản Demo đầy đủ ở `/demo-workspace/` có mẫu và Mock. Mỗi lựa chọn có cookie, SQLite và media tạm riêng. Backend công khai chặn nhập khóa, kết nối Live và sao lưu SQLite. Demo rút gọn ở `/preview` vẫn dùng được khi hết phiên. Có thể chạy riêng bản rút gọn với `APP_MODE=demo`.

Kế hoạch tài khoản, đăng nhập, quản lý gói, thanh toán và SaaS đã dừng. Các migration Phase 09.1 được giữ để tương thích. Trường ownership nullable chưa được dùng. [Local Mode](../user-guide/LOCAL_MODE.md) · [Demo Mode](../architecture/DEMO_MODE.md) · [Portfolio Render](../development/RENDER_DEPLOYMENT.md).

## Phase 10 · Xuất video nâng cao

Từ Timeline, người dùng Local chọn định dạng riêng cho mỗi lần xuất. Profile được lưu trong JSON của job cùng revision, có trong khóa chống trùng và được xác thực lại khi worker chạy. Giữ schema 7, cách đọc job cũ và giới hạn của khách Portfolio. Xem [cấu hình và kiểm chứng](../architecture/TIMELINE_RENDER.md).

## Phase 11 · Xưởng sản xuất tự động

Xưởng dùng Production Brief và đồ thị 22 công đoạn để điều phối dịch vụ cục bộ từ biên kịch tới xuất phim. SQLite schema 8 và PostgreSQL migration 004 lưu lần sản xuất, checkpoint, nhật ký và mẫu cấu hình. Các page hiện có vẫn sửa dữ liệu qua module nghiệp vụ. Khung Hình phát triển pipeline ngoại tuyến bằng Mock, phục vụ mục tiêu công cụ cá nhân và portfolio kỹ thuật. [Kiến trúc Phase 11](../architecture/PIPELINE_ARCHITECTURE.md)

Phase 11.11 mở rộng đầu vào có thể phối hợp và thêm kiểm tra trước khi sản xuất, ETA theo lịch sử, đo tài nguyên cùng phục hồi có kiểm tra lease. SQLite 009 và PostgreSQL 005 bổ sung index, giữ nguyên các bảng dữ liệu nghiệp vụ. Khi dừng bình thường, các worker đóng FFmpeg đang quản lý và giữ checkpoint để tiếp tục. Gói bàn giao dùng đường dẫn ổn định theo generation. [Tối ưu hiệu năng](../development/PERFORMANCE_OPTIMIZATION.md)

## Phase 12 · Trải nghiệm xưởng sản xuất

Các trang Local và xưởng khách Portfolio dùng cùng hệ thống màu, thành phần và điều hướng. Dashboard mở dự án, nhập nội dung và bàn giao thiết lập sang Xưởng tự động. Xưởng chia cấu hình thành sáu bước và nhóm 22 công đoạn thực tế qua dữ liệu SSE. Timeline có vùng xem trước, thư viện và thuộc tính có thể chỉnh kích thước. Hai lối vào Portfolio và tour Demo giữ hợp đồng phiên hiện hành. Phase 12 tiếp tục sử dụng SQLite 009 và PostgreSQL 005. [Kiến trúc giao diện](../architecture/UI_ARCHITECTURE.md) · [Bàn giao](PHASE12_HANDOFF.md)

## Phase 13.1 · Nền tảng AI và chi phí

Ứng dụng có registry model ngoại tuyến, cấu hình theo tác vụ/shot/dự án/nhóm/ứng dụng và Gateway dùng quyền Phase 04.1. Pipeline ghim model và ghi usage Mock cho các stage AI hoạt động. Model chưa có adapter được công bố với trạng thái nghiên cứu công khai hoặc chưa xác minh. Bảng giá, dự toán, ngân sách và giữ chi phí dùng số nguyên. Phase 13.1 chạy Live tắt. [Kiến trúc](../architecture/AI_PROVIDER_ARCHITECTURE.md) · [Bàn giao](PHASE13_1_HANDOFF.md)

## Phase 13.2 · Text AI và tư duy kịch bản

Kiến trúc Local có hai lớp kích hoạt. Từ Phase 13.3, launcher chung cho phép mở kết nối Text AI bằng xác nhận trong giao diện và người dùng chủ động bật quyền theo phiên sau khi xác minh tài khoản. Mỗi yêu cầu văn bản Cloud có dự toán, nonce gắn với revision và giữ ngân sách bằng Ledger. Worker Pipeline tạm dừng để người dùng xác nhận văn bản, dùng tiếp dữ liệu đã lưu và giữ quyền duyệt. Kết quả phân tích, đề xuất prompt và từng chương lưu theo revision. Xem [kiến trúc](../architecture/TEXT_AI_ARCHITECTURE.md) và [bàn giao](PHASE13_2_HANDOFF.md).

## Phase 13.2.1 · Phục hồi và đối soát

Gateway ghi khoản giữ và quyền gửi cùng transaction trước khi gọi adapter. Local hỗ trợ [đối soát theo chứng từ](../architecture/BILLING_RECONCILIATION.md) cho giao dịch văn bản mất mã phản hồi. Giữ SQLite v10 và PostgreSQL 006. Danh mục hiển thị riêng kết nối và kết quả tạo nội dung trong phiên. Chưa nghiệm thu tài khoản thật.

## Phase 13.3 · Kết nối và trải nghiệm

[Quản lý kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md) cho Local trên loopback. RAM theo phiên là mặc định, DPAPI Windows tùy chọn ngoài kho. Giao diện dùng chung dự toán, thẻ kết quả dự án và hướng dẫn theo ngữ cảnh. Chỉ Text AI có đường Cloud. [Media](../architecture/MEDIA_AI_INTEGRATION_PLAN.md) vẫn chờ tích hợp. [Bằng chứng ngoại tuyến](PHASE13_3_TESTING.md).
