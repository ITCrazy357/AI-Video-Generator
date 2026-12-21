# API cục bộ

## Portfolio Phase 14

Trang chủ hiển thị sáu mẫu công khai trước khi tạo phiên. `/portfolio` trỏ tới `/`. `/showcase` giữ trang giới thiệu và hai lựa chọn. Khi `/health` trả `needsSession: true`, ứng dụng mở phiên qua POST có Origin hợp lệ trước khi sửa. Với `Accept: application/json`, máy chủ trả 200 kèm cookie cho phiên mới. Biểu mẫu cũ nhận 303. Mỗi tiến trình khách tạo sáu dự án riêng từ đầu vào cho phép. Thao tác open nhận mã mẫu và trả UUID thật của phiên. Ghi và tải media dùng UUID của dự án đó.

`POST /portfolio/session` mở xưởng chính bằng cookie HttpOnly. `POST /pipeline` chỉ cho `op=story` với projects, open, status, save, still, capcut, render và cancelRender. Xưởng chính cho phép thêm quote và submit riêng với text và imageAI khi có tài trợ. Chặn mọi poll và tác vụ Kling. Dự toán chưa trừ trần, gửi sau xác nhận phải giữ được tiền trong cả hai sổ. `POST /access` chỉ cho list/check. Từ 14.1.2, khi đọc được sổ, `list` trả `trial` là số dư chung tính theo một phần tỷ USD. Không còn trường `session` cho hạn mức cá nhân. Không nhận khóa khách.

Dự án dùng POST /delete với id và rev để chuyển vào thùng rác. POST /list cung cấp trạng thái DELETED, POST /restore với id và rev hiện tại khôi phục lại ACTIVE. Không xóa media khỏi kho. Không nhận revision cũ hoặc cho phép khách truy cập kho khác.

## Giao diện Local 13.4

Mở trang HTML để nhận phiên. Dùng POST cùng Origin tới `/pipeline`, `op=story`. Các thao tác thay đổi dùng `id` và `rev` dự án. Khi nhận 409, đối chiếu phiên bản trước khi lưu tiếp.

| action | Phạm vi |
| --- | --- |
| projects, open, save, status | Thẻ dự án, kịch bản theo cảnh/câu/clip, nguồn cùng dự án và kết quả worker. |
| still, legacy | Dựng ảnh đã duyệt bằng FFmpeg hoặc liên kết lại clip cũ thành nguồn mới. |
| capcut | Clip đã duyệt nếu có shot, nếu không thì bộ tư liệu và danh sách thiếu. Có thể tải khi chưa render. |
| render | Tạo sequence mới, ghim revision và chạy từ FINAL_RENDER tới FINAL_VERIFICATION và DELIVERY. Chỉ trả liên kết MP4 sau kiểm tra. |
| cancelRender | Dừng lần xuất đang chạy của đúng dự án, revision và run. Giữ nguồn, chỉ chuyển trạng thái qua lệnh cancel của worker. |
| quote, submit, poll | Tác vụ text, imageAI hoặc kling. Mỗi submit cần confirmation gắn với phiên, dữ liệu, model, ngân sách và revision. Poll gửi kind=poll. Máy chủ chọn mã Kling đã lưu theo dự án và clip. Trường legacyPending khi mở dự án chỉ ra các clip Veo cũ cần đối soát thủ công. |

Đưa media vào `/timeline-upload/{id}` hoặc `/audio-upload/{id}`. Khóa OpenAI và Kling chỉ gửi qua X-Key khi lưu ở `/access`. `/ai-settings` quản lý budgets, save-budget, history và review-missing. Xem [quyền và trạng thái](../user-guide/AI_CONNECTION_MANAGEMENT.md).

### Khóa và phiên Local 13.4.3

- POST /access với op=list cho biết vault.supported, vault.saved, entries[].persisted, checkedAt và active. Phản hồi không chứa khóa.
- Nút Lưu khóa gửi op=save với group=text cho OpenAI hoặc group=video cho Kling, remember=true, confirmed=true và challenge của phiên. Windows DPAPI CurrentUser ghi tệp bằng thao tác đổi tên nguyên tử. Khi ghi thất bại, trả lỗi và giữ nguyên bản cũ. Thay đổi quyền shared của khóa đang dùng không gửi lại X-Key.
- restore yêu cầu xác nhận và không gọi mạng. disconnect bỏ tham chiếu trong phiên. forget với onDisk=true quên bản mã. Sau khi đổi khóa, phiên đã cấp quyền trước đó không được dùng khóa mới.
- cloud cho phép kiểm tra. test đọc thông tin model OpenAI hoặc kiểm tra quyền đọc tài khoản Kling. Kiểm tra entries[].state kể cả khi HTTP 200. activate cần READY và xác nhận hợp lệ. Local báo riêng trường hợp chưa kiểm tra, thiếu khóa, sai khóa, vượt tần suất và hết hạn mức. Không tự bật Live hay gửi lại yêu cầu.
- Video dùng group=video, provider=kling, model=kling-3.0, shared=false. Khi activate, usdPerSecond là chuỗi số thập phân USD theo giây do chủ tài khoản xác nhận. Để trống chỉ cho phép poll. Giá trong body quote hoặc submit không cấp quyền tạo video. Máy chủ ghim đơn giá đã xác nhận vào giao dịch.

## API và tài liệu các phase trước

Launcher Phase 14 dùng http://127.0.0.1:4287. Chạy trực tiếp bằng Node mặc định ở 4286. GET /health trả hasFF, hasProbe, provider và schema. GET /, /index.html, /ui.js và MP4 hợp lệ hỗ trợ giao diện. Media chỉ từ demo/1..3.mp4, output/UUID.mp4 hoặc storage/UUID/videos|exports/UUID.mp4.

Các thao tác dưới đây dùng POST /tên, Content-Type application/json và Origin trùng địa chỉ ứng dụng. Giới hạn body dưới 16 triệu ký tự. Không dùng khóa trong JSON.

| Đường dẫn | Body | Kết quả |
| --- | --- | --- |
| /list | {} hoặc {q} | Danh sách gồm cả lưu trữ và thùng rác, tìm theo tên |
| /get | {id} | Dự án, shots, jobs và missing |
| /create | {doc} | Tạo hoặc nhập JSON thành dự án mới |
| /save | {id,rev,doc} | Lưu nội dung, giữ đường dẫn và ID từ server |
| /rename | {id,rev,title} | Đổi tên |
| /duplicate | {id,rev} | Sao chép nội dung hiện hành, ID mới, không chạy lại job |
| /archive, /delete, /restore | {id,rev} | Đổi trạng thái, trả dự án |
| /migrate | {raw} | raw là chuỗi khung-1. Trả ids, checksum và index ban đầu hoặc repeated |
| /history | {id} | Danh sách scripts và versions |
| /script | {id,rev} | Nội dung một revision |
| /select | {id,rev,version} hoặc {id,rev,script} | Chọn UUID phiên bản cảnh hoặc số revision cũ của kịch bản |
| /start | {id,rev,scene,token} | UUID cảnh và UUID chống gửi trùng. Trả dự án có job |
| /poll | {id,job} | Kiểm tra mã nội bộ, không gửi lệnh tạo mới |
| /reconcile | {id,rev,job,external,confirmed:true} | UNKNOWN sang RUNNING nếu có mã, CANCELLED nếu đã xác nhận chưa gửi |
| /join | {id,rev} | Ghép theo thứ tự đã lưu, trả dự án có final |
| /snapshot, /backup | {id,rev} | ID snapshot hoặc bản có media, thư mục và checksum |
| /snapshots | {id} | Liệt kê bản sao |
| /recover | {id,snapshot,verify} | true chỉ kiểm tra, false hoặc bỏ qua tạo bản mới |
| /database-backup | {} | Đường dẫn SQLite và SHA-256 |
| /ideas, /write | {idea,style,ratio,secs,count,audio} | Tích hợp cũ đã tắt |

Ví dụ doc tối thiểu có một cảnh

```json
{"title":"Mưa","idea":"Đầu mùa","ratio":"16:9","secs":4,"count":1,"audio":false,"shots":[{"beat":"Mây","line":"Mưa đến","prompt":"Clouds"}]}
```

shots có thể rỗng trước khi soạn. Khi có cảnh số phần tử phải bằng count từ 1 đến 30. secs nhận 4, 6, 8. ratio nhận 9:16 hoặc 16:9. Gửi rev mới nhất nhận từ máy chủ. Lỗi trả JSON có error, 400 khi dữ liệu sai, 404 khi thiếu tài nguyên, 409 khi tranh chấp, 500 khi lỗi nội bộ. Khi mất phản hồi /start, đọc lại /get và đối soát trước khi tạo mới.

## Phase 03

GET /studio.html?id=UUID mở xưởng. GET /health trả schema 2 và textProvider mặc định mock. Trạng thái thật của cấu hình từng dự án nằm ở studio.config.provider.

POST /studio nhận id, op và rev cho thao tác ghi. Trả id, rev, studio, state, versions, usage, spent, warning và models. Dữ liệu trả về có thể lớn. Giới hạn tại máy cục bộ. Không gửi khóa trong body.

| op | Trường bổ sung | Kết quả |
| --- | --- | --- |
| get | không cần rev | Phiên bản hiện tại hoặc brief mặc định |
| save | một hoặc nhiều trường brief, ideas, selected, favorites, outline, script, mode, config | Lưu bản đầy đủ của từng trường được gửi |
| generate | step, token UUID duy nhất, operation UUID chung cho chuỗi | Thực hiện một bước, lưu kết quả sau khi kiểm tra |
| lock | sceneId | Đảo trạng thái khóa |
| decide | name, index tính từ 0, choice accepted hoặc rejected | Ghi quyết định cho một đề xuất |
| apply, discard | không | Áp dụng hoặc bỏ bản sửa đang xem |
| approve, archive | không | Duyệt hoặc lưu trữ |
| restore | version là rev trước | Tạo nháp mới từ lịch sử biên kịch |
| reconcile | request, confirmed=true | Xác nhận UNKNOWN thất bại sau khi đối soát |

step nhận ideas, direction, outline, screenplay, dialogue, continuity, review hoặc revision. ideas nhận count 3, 5, 10 hoặc 1 khi đã chọn ý tưởng, instruction combine hoặc variation. revision nhận instruction, tùy chọn sceneId và đoạn selected với start/end trong action. Dùng /script với id và rev để xem chi tiết bản cũ. Lỗi 400 khi validation hoặc quota, 409 với xung đột hay token lặp, 422 khi phản hồi không hoàn chỉnh hoặc nhà cung cấp báo lỗi.

## Phase 03.1 • AI văn bản

GET /health cho biết mặc định của máy chủ. Xem trạng thái từng phiên bằng POST /studio với id và op=get. Gửi rev hiện tại khi thay đổi. Đọc connection và thông tin sử dụng trong phản hồi.

| op | Dữ liệu và điều kiện |
| --- | --- |
| connect | provider, model và header X-Key. Kiểm tra connection.ready và lỗi kể cả khi HTTP 200 |
| activate | provider và model đã kiểm tra, confirm=true sau khi người dùng xác nhận |
| disconnect | Xóa khóa phiên, không tự chuyển sang Mock |
| mock | Người dùng chủ động chọn lại mô phỏng |
| generate | Với Live, thêm expectedProvider, expectedModel và confirm=true cho đúng một bước |
| cancel | token UUID của lượt đang chạy. Hủy không đảm bảo miễn phí |

## Phase 04

POST /library dùng id và op=get để đọc items, history, images, scripts đã duyệt, rev dự án và seq thư viện. Gửi cả rev và seq khi ghi. op=save gửi item với version hiện tại. op=upload thêm file gồm name và data base64 thuần, view và tùy chọn replace là ID ảnh. op=reuse gửi from là dự án nguồn, profile và version nguồn. HTTP 409 khi cũ. GET /reference/{project}/{image} trả ảnh đã kiểm tra hoặc 404. POST /sample với index 0–4 tạo một dự án độc lập. Không dùng header khóa. /health trả schema 3, liveText disabled mặc định.

## Phase 04.1

POST /access không cần id dự án. op=list trả entries, shared (tên provider), usage và enabled. op=check nhận group theo tên tab, capability theo ai-contract.mjs. op=save hoặc test nhận group, mode, provider, model, shared và X-Key tùy chọn. op=disconnect nhận group và revoke=true nếu thu hồi chia sẻ. Thiếu quyền trả access với state, allowed, reason và message. Endpoint generation kiểm tra lại độc lập. /studio op=connect cũ được chuyển tới cùng bộ quản lý phiên. /health.provider là adapter video nội bộ cũ, videoMode và textProvider phản ánh lựa chọn của phiên, liveText cho biết công tắc kết nối máy chủ.

## POST /board

JSON cùng origin, id dự án và op. list trả về nguồn, bản duyệt, tài sản, ảnh, lịch sử bảng. get đọc board và version tùy chọn. save nhận rev dự án, seq thư viện và doc có version kỳ vọng, bằng 0 khi tạo. Trả về version mới và boards. HTTP 409 khi xung đột, không tự gửi lại. upload dùng rev, seq và file gồm name và data base64.

ai đi qua guard trước khi thực hiện mô phỏng. animatic khởi tạo bằng board và version, sau đó gửi token, index và frame JPEG base64 theo thứ tự, kết thúc bằng token không có frame để nhận path, width, height, fps, frames, seconds.

## Video Production

POST /production dùng JSON cùng origin, id dự án và op. overview trả về board, capability, cấu hình và video import. plan nhận board/version, manifest tùy chọn, scope, shots, settings và shotSettings. create nhận thêm token UUID, priority, reuse và paused. state nhận batch, board và version. batch nhận action pause, resume hoặc stop. job nhận cancel, retry hoặc resolve sau xác nhận. log trả lượt xử lý nội bộ. review quản lý take. package, mapping, assembly, rough và proxy xử lý các tệp cục bộ.

POST /production-upload/PROJECT nhận application/octet-stream với X-File-Name mã hóa URL. GET /production-events/PROJECT là SSE thông báo cập nhật và heartbeat. Giao diện gọi state khi reconnect và polling. GET video dùng Range và MIME theo loại tệp trong kho.

## Quality Control

POST /quality dùng id dự án, JSON và cùng origin. overview trả preset, batch, clip và lịch sử. enqueue nhận idempotency token, scope, board/version, shot/take, batch, rough hoặc import, mức ưu tiên và cấu hình. state xem tóm tắt; detail trả metrics, issue và approval. queue hỗ trợ pause, resume, cancel và retry. findings sửa nhiều vấn đề. approve áp dụng theo item, cảnh hoặc run. evidence lấy frame theo index/giây và có thể giữ ảnh. report trả JSON, zip đóng gói ảnh đã giữ, manifest bàn giao QC. repair đưa job sửa vào Phase 06. vision xử lý Mock riêng hoặc guard Cloud. Kết nối /production-events/PROJECT nhận event update và dùng polling khi mất kết nối.

## Timeline

POST /timeline nhận id và op. list trả bản dựng, storyboard duyệt, media. create có thể nhận board/version. get nhận sequence và version tùy chọn; trả doc, revision, lịch sử, QC, media và render. save nhận sequence, revision hiện tại và doc, trả 409 khi xung đột. restore nhận thêm version lịch sử, tạo revision mới. render cố định revision và token, nhận preview, burnSubtitles, allowDraft. renders và job trả tiến độ hoặc hủy/thử lại.

POST /timeline-upload/PROJECT nhận cùng origin, application/octet-stream và X-File-Name mã hóa URL. Video chuyển qua import Phase 06. Âm thanh và ảnh được giải mã rồi lưu riêng. SSE /production-events/PROJECT tiếp tục dùng chung.



## Audio Phase 09
`POST /audio` nhận `id` và `op`. Dùng `capabilities`; `waveform` với source, start, duration, bins; `inspect` với source; `extract` với source, stream. Các thao tác `suggest`, `voice`, `manifest`, `verify-manifest` dùng sequence và revision. Voice nhận cue và mode local/mock; chế độ mock cần confirmMock. Tác vụ cloud kiểm tra nhóm TTS, STT, music hoặc lip-sync bằng cơ chế quyền hiện có. `POST /audio-upload/:id` nhận octet-stream, X-File-Name đã mã hóa, X-Audio-Stream (mặc định 0), và X-Voice-Recorded khi người dùng thu âm. Định tuyến dùng loopback Host/Origin chung. `POST /timeline` với op render và audio true tạo WAV; stems true tạo thêm WAV nhóm. MP4 hỗ trợ language và burnSubtitles.


## Phase 10 · Timeline

`POST /timeline` với `op=list` trả thêm `advancedExport`. Khi cờ này bật, `op=render` nhận thêm đối tượng `output` tùy chọn bên cạnh id, sequence, revision, token và các lựa chọn phụ đề, nháp. Ví dụ cho riêng trường `output` bên dưới.

```json
{"size":"1080","aspect":"9:16","fit":"contain","fps":"30/1","codec":"h264","control":"bitrate","value":8,"encoder":"auto"}
```

- Tất cả tám khóa phải có khi truyền `output`. Giá trị được kiểm bằng `shared/export-profile.mjs`. Xem [tập giá trị và ý nghĩa](TIMELINE_RENDER.md). `fit` nhận `contain` hoặc `crop`, `fps` nhận `source` hoặc chuỗi tử/mẫu, `codec` nhận `h264` hoặc `hevc`, `encoder` nhận `auto` hoặc `cpu`. `control=crf` yêu cầu CPU.
- Cấu hình sai, thừa khóa, kết hợp WAV hoặc preview trả 400. Khách Portfolio gửi cấu hình nâng cao bị từ chối 403. Dùng lại token với cấu hình khác trả 409. Bỏ trường này để giữ cách xuất mặc định.
- `op=renders` trả cấu hình đã chuẩn hóa trong `request.output`. Kết quả có `fpsRatio`, `frames`, `sourceFrames`, `sourceSeconds`, `audioSamples`, `encoder`, `fallback`, `draft`, `qcWarnings` và `meta.sha`. Thông số JSON được kết xuất ở trình duyệt từ danh sách trường cho phép.

## API điều phối Phase 11

Gửi POST JSON đến /pipeline. Tạo hoặc nhân bản dùng token UUID, cập nhật dùng run và revision. Khi trả 409, đọc lại lần chạy trước khi chỉnh tiếp.

| Nhóm | op |
| --- | --- |
| Chuẩn bị | parse, estimate, templates, save-template |
| Lần sản xuất | create, list, get, duplicate |
| Điều khiển | start, pause, resume, cancel, run-stage, mode, retry, reconcile |
| Duyệt | approve, reject |
| Tạo lại và bàn giao | impact, regenerate, package |

SSE tại /production-events/{project} báo có thay đổi sau commit. Đăng ký theo dự án rồi đọc get lấy tiến độ và checkpoint. Xưởng chính thức công khai không mở route này. Demo đầy đủ chỉ mở các thao tác trong ranh giới Mock theo phiên.

Phase 11.11 thêm `preflight` để kiểm đầu vào, `rough-cuts` để đọc các bản ghép của dự án, `eta` để đọc ước tính và `resources` để đọc tài nguyên Local. `list` hỗ trợ `limit` từ 1 đến 80 và con trỏ `before` lấy từ `next` của trang trước. `preflight` không ghi bản nháp. `create` kiểm lại và ghim revision trên backend trước khi tạo run.

```mermaid
sequenceDiagram
 participant UI as Trình duyệt
 participant API as API
 participant DB as Database
 participant W as Worker
 UI->>API: create với token
 API->>DB: Ghi run và công đoạn trong transaction
 UI->>API: start với revision
 W->>DB: Claim công đoạn và lưu lease
 W->>DB: Ghi checkpoint hoặc kết quả
 DB-->>UI: SSE sau commit
 UI->>API: get
 API-->>UI: revision và tiến độ
```

## POST /ai-settings · Phase 13.1

Gửi JSON từ origin của ứng dụng. Route đi qua session hiện hành và không nhận `X-Key`.

| `op` | Đầu vào và kết quả |
| --- | --- |
| `catalog` | Trả catalog, version, nguồn, metadata model và trạng thái kết nối đã lọc. |
| `routing`, `save-routing` | Lấy lựa chọn theo `project` hoặc lưu `scope`, `task`, `model` và `revision`. Scope SHOT cần `shot`. `model: null` xóa lựa chọn bằng bản revision mới. |
| `estimate` | Trả từng dòng và tổng theo `input`. Một số dòng và tổng có thể là `null` khi giá chưa đủ. |
| `budgets`, `save-budget` | Local. Đặt phạm vi, `usd` dạng chuỗi, revision, ngưỡng cảnh báo và giới hạn song song/thử lại/tạo lại. |
| `history`, `errors` | Local. Tối đa 100 bản ghi gần nhất đã lọc, có thể giới hạn bằng `project`. |

Portfolio chỉ đọc catalog Mock và mô phỏng dự toán. Demo cho lưu định tuyến Mock cấp ứng dụng của phiên. Pipeline nhận `ai.profile` và `ai.models` trong `create`, nhận `aiModel` khi tạo lại phần được hỗ trợ. Run lưu snapshot. HTTP có thể trả thêm `code` khi chọn sai capability, thiếu giá hoặc gặp giới hạn ngân sách. [Gateway](../archive/AI_PROVIDER_GATEWAY.md)

## Phase 13.2 · Văn bản có xác nhận

`/studio` có `preview` và `generate` cho Text AI Cloud. Cùng token, operation, revision, model và nội dung phải khớp nonce từ bản xem trước. `activate` yêu cầu kết nối READY và xác nhận trong phiên. `invoice-live` ghi khoản đối soát có mã giao dịch khớp, do người dùng xác nhận. Các thao tác chương, hồ sơ và prompt dùng revision cũ để phát hiện chỉnh sửa đồng thời.

`/pipeline` nhận `ai.textMode`. Với `CLOUD`, `text-preview` và `text-submit` chỉ dùng ở stage văn bản đang BLOCKED. Trình dựng tiếp tục dùng nguồn đã chọn và yêu cầu quyền duyệt độc lập. [Kiến trúc](TEXT_AI_ARCHITECTURE.md)

## Phase 13.2.1 · Đối soát ngoại tuyến

`POST /ai-settings` bổ sung hai thao tác giới hạn cho phiên Local và dự án đang hoạt động. Không yêu cầu bật Live. Demo và Portfolio từ chối cả hai.

| Thao tác | Dữ liệu và điều kiện |
| --- | --- |
| `unresolved` | `project`. Trả tối đa 100 khoản Cloud `UNKNOWN` cũ nhất, gồm cả giao dịch thiếu mã phản hồi. |
| `review-missing` | `project`, `request`, `provider`, `model`, `updated` phải khớp đúng bản ghi văn bản thiếu mã. Cần `confirmed: true` và `documentId` riêng cho giao dịch. `decision: BILLED` cần `usd` là chuỗi số dương. `NOT_BILLED` yêu cầu bằng chứng nhà cung cấp không tính phí và bỏ trường `usd`. |

Mã chứng từ dài 6–96 ký tự, bắt đầu bằng chữ hoặc số ASCII, có thể chứa dấu chấm, gạch dưới, gạch ngang và gạch chéo. Không dùng ID nội bộ làm mã chứng từ. Giao dịch đã thay đổi, không khớp hoặc dùng lại chứng từ trả 409. [Quy trình và giới hạn](BILLING_RECONCILIATION.md)

`catalog` bổ sung `implemented`, `accountAccess` và `generatedInSession` theo từng model. `documentedModels` đếm model có tài liệu công khai. `verifiedModels` đếm model có kết nối READY trong phiên hiện tại.
