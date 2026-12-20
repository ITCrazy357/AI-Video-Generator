# Kiến trúc Khung Hình

Từ Phase 13.4, [Local bốn bước](../user-guide/USER_FLOWS.md) dùng frontend/local/pipeline/workspace.js và backend/pipeline/story.mjs. Các URL cũ vẫn dẫn tới workspace. Portfolio tiếp tục dùng các trang công cụ riêng. Bộ phân giải backend/media-tools.mjs dùng chung cho server và test. Launcher Local cho phép [cấu hình Cloud theo phiên](../user-guide/AI_CONNECTION_MANAGEMENT.md). Kho Windows độc lập với SQLite, PostgreSQL và backup. Các mô tả theo phase bên dưới phản ánh thời điểm triển khai.

## Tổ chức mã nguồn hiện tại

Mỗi màn hình Local có HTML, CSS và JavaScript trong một thư mục tính năng dưới `frontend/local/`. Portfolio và media công khai nằm trong `frontend/demo/`. Các thành phần dùng chung ở trình duyệt nằm trong `frontend/common/`. Module nghiệp vụ có thể nạp từ cả Node.js và trình duyệt nằm trong `shared/`.

Router Local ánh xạ các URL trang hiện có đến vị trí nguồn mới. Hai chế độ chỉ phát các module được liệt kê trong allowlist và chuyển hướng URL module cũ đến đường dẫn tương ứng. Demo tiếp tục phát media qua `/portfolio-media/` và chỉ đóng gói tài nguyên cần cho Demo. `KH_HOME`, SQLite, kho media Local và cơ chế revision giữ nguyên.

## Kiến trúc Phase 02

Một tiến trình Node.js trên loopback phục vụ một người dùng Windows, nhiều tab. Dùng Node đã kiểm tra 22.23.2, SQLite 3.51.3 tích hợp. Launcher kiểm tra khả năng nạp node:sqlite và backup. Không cần npm cho ứng dụng. Node hiện in cảnh báo thử nghiệm cho module này.

| Tệp | Trách nhiệm |
| --- | --- |
| frontend/local/home/ | Hiển thị, chuyển dự án, kiểm tra bản cũ, debounce, bản nháp từng tab, điều phối thao tác và xuất JSON/SRT |
| app.mjs | HTTP, kiểm tra Host và Origin, giới hạn body, GET theo danh sách cho phép và hỗ trợ Range |
| backend/config.mjs, errors.mjs | Đường dẫn, port, provider, FFmpeg và lỗi công khai |
| controllers.mjs | Bảng định tuyến POST, chọn thao tác và chuyển dữ liệu |
| validators.mjs, services.mjs | Chuẩn hóa dữ liệu được phép, vòng đời dự án và ghép phim |
| database.mjs, migrations/ | SQLite, transaction đồng bộ và phiên bản schema |
| repository.mjs | Đọc ghi phiên bản, liên kết cảnh, asset, chi tiết dự án |
| migration.mjs | Chuyển dữ liệu trình duyệt có sao lưu, đối chiếu và chống nhập lặp |
| jobs.mjs, providers.mjs | Nhật ký gửi và polling, khôi phục khi khởi động, bộ mô phỏng và lịch sử cũ |
| storage.mjs, recovery.mjs, restore-offline.mjs | Đường dẫn, kiểm tra tệp, sao chép, FFmpeg, backup và phục hồi |

## Bất biến dữ liệu

SQLite là nguồn dữ liệu chính. Mỗi lần lưu bắt đầu BEGIN IMMEDIATE, đọc lại rev, ghi tài liệu và phiên bản cảnh cần thiết rồi cập nhật projects trong cùng transaction. Mỗi dự án chỉ có một bản hiện hành. Chọn bản cũ tạo revision mới. Đổi cấu hình sau khi có cảnh tạo dự án khác. Cảnh được định danh theo project và vị trí cố định trong Phase 02, chưa có kéo thả sắp xếp.

Trình duyệt debounce 450 ms, tuần tự hóa request, đẩy thay đổi trước khi chuyển dự án. Xung đột trả 409, giữ bản nháp cho phép sao chép hoặc bỏ sau xác nhận. sessionStorage giữ bản nháp theo tab để tải lại, localStorage giữ ID mở gần nhất và nguyên dữ liệu khung-1. Nếu đóng hẳn trình duyệt khi chưa lưu, ổ đĩa đầy hoặc trình duyệt chặn lưu trữ, phần chưa được SQLite xác nhận có thể mất.

## Tác vụ

Gửi có token UUID. Ghi SUBMITTING và attempt SUBMIT trước I/O. Khi nhận mã chuyển RUNNING. Poll chỉ dùng external đã có. Mỗi lần kiểm tra được ghi riêng. Hoàn thành ghi phiên bản có video, model, request, thời gian, chi phí nếu biết và liên kết asset trong một transaction. Tác vụ không rõ kết quả gửi chuyển UNKNOWN. Khởi động lại không phát sinh request AI. Người dùng cần đối soát trước khi gắn mã ngoài hoặc xác nhận chưa gửi. Dựng lại cần thao tác mới và token mới. Không tự retry generation. PENDING được schema dự phòng, luồng trực tiếp bắt đầu ở SUBMITTING.

Chỉ dùng Mock khi chọn thử nghiệm. Luồng sản xuất sử dụng OpenAI trực tiếp và Google Veo. Xem [điều kiện gửi và giới hạn](MEDIA_AI_INTEGRATION_PLAN.md).

## Phạm vi

Mỗi thư mục dữ liệu chỉ chạy một tiến trình. KH_HOME đổi thư mục dữ liệu, KH_PORT đổi cổng, KHUNG_HINH_NO_BROWSER=1 ngăn mở Explorer. Khi đổi KH_HOME cần cung cấp demo/ và output/ cũ nếu dùng đường dẫn tương ứng. Giao diện không có xác thực đa người dùng. Mọi tab trên cùng máy dùng chung thư viện SQLite. Không công khai cổng.

Các tệp đầu ra mới có tên UUID. Giao dịch SQL không rollback filesystem. Sự cố có thể để lại tệp hoặc thư mục không được tham chiếu. Không tự dọn. Sao chép, tính hash và truy vấn SQLite đồng bộ có thể làm giao diện chờ khi dự án lớn. Để đổi DB cần thay lớp truy vấn SQL ở repository, jobs, recovery, migration và driver. Thêm provider qua providers.mjs và kiểm tra mapping trạng thái, model, metadata trước khi kích hoạt.

## Phase 03 • Văn bản

studio.html?id=UUID phục vụ giao diện biệt lập. POST /studio đi qua controllers rồi backend/text/workflow.mjs. Bộ điều phối chuẩn hóa brief, kiểm tra revision, giữ ngân sách và ghi usage_logs trước I/O. prompts.mjs tách vai trò khỏi dữ liệu. adapters.mjs và mock.mjs tạo cùng dạng kết quả. schema.mjs kiểm tra cấu trúc lẫn quy tắc nghiệp vụ. Kết quả hợp lệ và nhật ký thành công được ghi trong cùng transaction có kiểm tra lại rev. Không giữ khóa database trong lúc chờ mạng.

studio.script.scenes đại diện phân cảnh kể chuyện độc lập với scenes/scene_versions của clip Phase 02. Đổi thứ tự trong xưởng không sửa hoặc tạo clip. Bảng scripts giữ lịch sử chung cho hai màn hình. Trình dựng không ghi đè studio khi lưu form cũ. Thao tác chọn revision toàn dự án trong trình dựng phục hồi cả tài liệu ở thời điểm đó. Để chỉ phục hồi biên kịch, dùng tab Phiên bản trong xưởng.

Các mô-đun và giới hạn gọi thật xem AI_PROVIDERS.md. Quy tắc kiểm tra xem SCRIPT_SCHEMA.md. Hướng dẫn sử dụng xem SCRIPT_WORKFLOW.md.

## Phase 03.1 • AI văn bản

studio.js tách lựa chọn đang kiểm tra khỏi chế độ đang chạy. app.mjs kiểm tra Origin và dùng cookie kh31 HttpOnly, SameSite=Strict. Từ Local 13.4.2, backend/text/session.mjs chỉ giữ tham chiếu khóa và trạng thái. backend/ai/windows-vault.mjs thực hiện DPAPI và đối chiếu khóa trước khi dùng. adapters.mjs cố định máy chủ, hỗ trợ hủy qua AbortSignal và lọc lỗi. workflow.mjs kiểm tra phiên, rev, model, xác nhận và ngân sách trước khi tạo nội dung. Kiểm tra kết nối chỉ dùng GET phía nhà cung cấp. Không tự đổi model hoặc trả kết quả Mock khi Live lỗi.

## Phase 04 • Thư viện

Trang dựng và Xưởng mở library.html theo ID dự án. Từ bản duyệt truyền rev và scene. creative.mjs dùng chung quy tắc đọc dữ liệu, phân tích, dựng prompt, kiểm tra và lớp provider. backend/library.mjs xác thực ghi trong transaction. backend/images.mjs quản lý tệp, giải mã và sao chép. backend/samples.mjs tạo mẫu độc lập. Các thao tác lưu hồ sơ không viết thêm bản kịch bản. Đọc [quản lý tài sản](../user-guide/ASSET_MANAGEMENT.md).

## Phase 04.1 • Quyền truy cập

ai-contract.mjs dùng chung tên nhóm, capability và phân loại lỗi. backend/access.mjs giữ cấu hình RAM, kiểm tra phiên, khóa và model trước khi cấp quyền. backend/local-access.mjs kiểm tra danh mục nội bộ khi cấu hình. ai-ui.js dùng chung dialog và điều hướng. api-settings.html hoạt động khi chưa có dự án. Xem [AI_ACCESS_CONTROL.md](AI_ACCESS_CONTROL.md).

## Phase 05

storyboard.js điều phối giao diện. planning.mjs tính timeline. camera.mjs dựng thông số và sơ đồ. production.mjs kiểm tra và lập manifest chung cho trình duyệt và Node. board-media.js dựng hình và gửi trang sang board-pdf.js. backend/storyboard.mjs kiểm tra quyền, nguồn, khóa và phiên bản trong transaction. board-store.mjs ghi lịch sử. backend/animatic.mjs chạy FFmpeg ở tiến trình riêng. Chi tiết tại [Storyboard](../user-guide/STORYBOARD.md).

## Phase 06

video-production.js chọn nguồn và điều phối màn hình. video-plan.mjs xác minh manifest với dữ liệu nguồn và lập đồ thị. video-queue.mjs dùng SQLite worker lease, ghi trạng thái và phát SSE. video-providers.mjs công bố adapter có thật, video-media.mjs quản lý FFmpeg, video-package.mjs tạo ZIP offline. video-recovery.mjs phục hồi production sang ID mới. Xem [Sản xuất video](VIDEO_GENERATION.md).

## Phase 07

quality-metrics.mjs giải mã và tính dấu hiệu cục bộ. quality-analysis.mjs kiểm tra nguồn, metadata, hình ảnh và độ bao phủ. quality-queue.mjs lưu lượt phân tích độc lập với job render, dùng chung tầng SQLite transaction, hạn mức tải máy và SSE. quality.mjs điều phối duyệt, sửa qua Phase 06 và manifest. quality-compare.js vẽ canvas và đồng bộ hai video theo timestamp. quality-recovery.mjs sao lưu ảnh đã giữ.

## Phase 07.1

app.mjs giữ vòng đời. backend/http tách định tuyến, request và phục vụ tệp. project-events.mjs giữ SSE. worker-runtime.mjs giữ lease, heartbeat, giới hạn tiến trình và bộ hẹn giờ. Việc claim, phục hồi và các trạng thái thuộc từng hàng đợi riêng.

## Phase 08

timeline-model.mjs là engine frame dùng chung. Timeline HTML/JS/CSS dùng timeline-preview.js cho playback tương tác. Backend timeline-store.mjs xác thực nguồn và revision. timeline-media.mjs giữ clip nhập đã kiểm tra. timeline-queue.mjs và timeline-render.mjs điều phối render offline. timeline-recovery.mjs tham gia backup. Không thay order của lớp dữ liệu script, storyboard và take.



## Âm thanh và phụ đề Phase 09
`audio-model.mjs` tạo kế hoạch mix chia sẻ giữa `timeline-preview.js` và `backend/audio-engine.mjs`. `subtitle-model.mjs` xử lý mốc SRT/VTT và cảnh báo. `backend/audio.mjs` xử lý điều phối, manifest và cue từ storyboard. `backend/audio-media.mjs` nhập, đo, trích luồng và waveform. `backend/audio-voice.mjs` gọi Windows Speech cục bộ hoặc sinh tín hiệu MOCK rõ nhãn. Cả WAV và MP4 chạy qua `backend/timeline-queue.mjs`. `audio-workspace.js` là bảng trong Timeline, dùng cùng snapshot, undo/redo và autosave.




## Phase 09.1 · Lớp database và runtime

`backend/database.mjs` định tuyến one/all/run/tx. `backend/db/sqlite.mjs` bọc SQLite và tuần tự hóa truy vấn ngoài transaction. `backend/db/postgres.mjs` bọc pg pool, cú pháp khác biệt và advisory locks. Các repository, controller và worker await thao tác dữ liệu. SSE phát thay đổi sau commit. Image Linux giữ frontend và phân quyền cục bộ hiện có trong profile test. Profile production khóa API/media/SSE trong giai đoạn chuẩn bị. [Cấu hình](../development/ENVIRONMENT_SETUP.md) · [PostgreSQL](../development/POSTGRESQL_SETUP.md)

## Phase 09.2 · Hai mode

App chọn router Local hoặc Demo trước khi nạp database. Demo router dùng allowlist, mock văn bản dùng chung, và phục vụ media gói sẵn với Range/ETag. Browser tạo bản sao dự án, sử dụng module tài sản, storyboard và Timeline hiện có. Xác định chức năng được phép chạy trên từng mode tại [Feature flags](../development/FEATURE_FLAGS.md).

## Bộ điều phối Phase 11

```mermaid
flowchart LR
 UI[Xưởng tự động] -->|JSON và revision| HTTP[API pipeline]
 HTTP --> DB[(SQLite hoặc PostgreSQL)]
 DB --> W[Worker có lease]
 W --> S[Biên kịch và tài sản]
 W --> B[Storyboard và manifest]
 W --> Q[Hàng đợi video và QC]
 W --> T[Timeline và audio]
 Q --> M[(Media bất biến)]
 T --> M
 W --> Z[Xác minh MP4 và ZIP]
 Z --> M
 DB --> E[SSE sau commit]
 E --> UI
```

Backend gọi dịch vụ nội bộ và lưu checkpoint theo ID hàng đợi con. Thao tác dài ngoài giao dịch chỉ công bố đầu ra nếu vẫn giữ lease. Frontend sử dụng SSE để làm mới trạng thái và polling khi mất kết nối. [Chi tiết](PIPELINE_ARCHITECTURE.md)

## Phase 13.1 · Provider và chi phí

`backend/ai/` chứa registry, routing, pricing, ledger và gateway. API Settings đọc metadata, ước tính, lưu quyền ưu tiên model và ngân sách. Gateway tái sử dụng quyền Phase 04.1. Văn bản đi qua adapter cũ và giữ format/usage cũ. Pipeline dùng cùng checkpoint, lease, heartbeat và approval đã có, ghim phiên bản model/phương án lúc tạo run và đánh dấu stage Local hoặc Mock. Sổ giữ tiền chỉ có đường gọi nội bộ, đã thử với adapter loopback. [Ranh giới và danh sách adapter](AI_PROVIDER_ARCHITECTURE.md)
