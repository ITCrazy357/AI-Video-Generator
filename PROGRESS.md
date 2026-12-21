# 14.1.2 · Phản hồi khi chờ AI và hạn mức chung

Bản ghi cho thấy sau khi thêm cảnh thứ ba còn trống, thao tác duyệt đặt nháp sang trạng thái đã duyệt trước khi máy chủ kiểm tra. Lần lưu thất bại lặp lại ở mỗi lần bấm. Xưởng và máy chủ nay cùng xác định cảnh thiếu nội dung. Xưởng giữ nháp ở bước Kịch bản, đánh dấu ô cần sửa, cho bỏ cảnh hoặc bổ sung mô tả. Mở lại nháp lỗi cùng revision cũng cho phép chỉnh sửa.

Khi lập dự toán, kiểm tra kết nối, đọc hạn mức, viết kịch bản, tạo ảnh hoặc chờ Kling, xưởng báo tác vụ đang chạy. Hộp xác nhận tách riêng với lúc thực sự gửi. Đã kiểm tra hủy, lỗi và chế độ giảm chuyển động. Portfolio chỉ tài trợ OpenAI cho văn bản và ảnh.

Bỏ trần 0,50 USD theo phiên Portfolio. Tất cả phiên dùng chung trần dự toán 2 USD trong PostgreSQL, tính cả khoản đã giữ. Không thay đổi migration, sổ cũ hoặc chính sách Local. Kiểm thử trên bản sao riêng với Live tắt, HTTP giả và PostgreSQL 17 tạm. Một phiên giữ 0,90 USD qua bảy yêu cầu. Các phiên cạnh tranh, mở lại sổ, trùng token và mất kết nối không làm vượt trần.

Đạt 16/16 hồi quy, ai-wait, phase133, phase134, phase1341, phase134-browser, phase134-cloud, portfolio, portfolio-credit, demo và Docker 512 MiB một CPU với MP4, ZIP, Range. Không gọi API tính phí. Các bài thử không xác nhận chất lượng đầu ra hoặc số dư tài khoản của nhà cung cấp.

# 14.1.1 · Dự án và OpenAI trên Portfolio

Từ bản ghi màn hình, OpenAI bị tạm ngưng trước bước lập dự toán. Trước phát hành, GitHub và Render cùng ở fa8e397. /health trả trialConfigured=false, chưa thể kết luận hết số dư hoặc OpenAI từ chối khóa. Kiểm tra lại hai biến riêng trên máy chủ, bỏ khoảng trắng và dấu nháy bao ngoài. /health thêm mã trạng thái cấu hình. Cài đặt phân biệt cấu hình thiếu, không đọc được sổ và hết hạn mức. Không dùng khóa Local thay thế hay đặt lại sổ. Trần 0,50 USD mỗi phiên và 2 USD toàn đợt giữ nguyên.

Thêm Xóa có xác nhận và Thùng rác dùng lại trạng thái DELETED cùng thao tác restore, giữ nguyên kiểm tra revision, việc đang chạy và media. Mẫu ngoài phiên có mục Xóa dự án trong menu. Kiểm thử trên bản sao tách biệt với Live tắt, không sử dụng khóa thật hoặc thay đổi dữ liệu cá nhân.

Đạt npm test 16/16, phase134-cloud, phase134-browser, phase1341, local-launch, demo, portfolio, portfolio-credit với PostgreSQL 17 và OpenAI giả. Chrome xác nhận hủy xóa, tải lại, khôi phục đúng dự án và MP4. Docker full-portfolio 512 MiB chạy không có mạng, kiểm trạng thái, gói CapCut, MP4 và Range. Bằng chứng ngoài Git tại `output/phase14/check-135417/evidence/`. Bản này được phép push và triển khai. Đối chiếu /health sau khi Render áp dụng, chưa xác minh bằng yêu cầu AI có phí.

# Phase 14 · Hạn mức OpenAI cho khách

Theo yêu cầu tiếp theo, xưởng chính cho khách dùng khóa OpenAI của chủ ứng dụng để tạo kịch bản và ảnh. Cần có KH_PORTFOLIO_OPENAI_KEY và KH_PORTFOLIO_DATABASE_URL phía máy chủ. Chỉ giữ tiền sau xác nhận, trần 0,50 USD mỗi phiên và 2 USD cho toàn đợt. Không cấp quyền lưu khóa, tạo video Kling hay dùng AI thật ở Demo. Giữ kiểm tra hết hạn trước mỗi yêu cầu, chức năng hủy dựng và nhập thủ công. Không thay schema hay sổ hiện có.

Kiểm thử tách biệt với Live tắt, OpenAI giả và PostgreSQL 17 trên loopback. Một kịch bản và hai ảnh dùng vừa 0,50 USD. Chặn lệnh tiếp theo, lệnh trùng và ghi vượt trần từ nhiều kết nối đồng thời. Thử khởi động lại, mất sổ và hết phiên. Chrome 1366×768 và 390×844 hiển thị hai số dư. Hồi quy 16/16, portfolio, demo, phase134-browser, phase134-cloud đều đạt. Bằng chứng ngoài Git tại `output/phase14/evidence-01a29485/openai/`.

Render vẫn chạy fa8e397, kiểm tra /health trả trialConfigured=false. Đã thử bản sao đúng commit đó bằng PostgreSQL riêng và khóa giả. Chưa xác minh tài khoản thật, chưa gọi API tính phí, chưa thay biến môi trường, chưa push hoặc triển khai bản này.

# Phase 14 · Nghiệm thu cục bộ từ 87c8aa6

Tách nhánh `codex/phase-14-local` để giữ nguyên máy chủ hiện tại và Render. Phạm vi cuối cùng theo yêu cầu mới nhất là OpenAI, Kling AI và khách dùng mẫu không gọi Cloud. Không thay AGENTS, không đụng kho dự án cá nhân hay dịch vụ đang chạy. Mốc đo tại 87c8aa6 ngay trước chỉnh sửa. Git quản lý 414 tệp với 11.958.744 byte tại mốc này. Kho chính có data 224.418.070, storage 32.453.835, output 14.808.839.550, tools 168.633.671, examples 20.013.840 và node_modules 475.189 byte. Các phạm vi có thể giao nhau. Giữ nguyên để bảo toàn tệp nguồn và tham chiếu.

Đối chiếu ban đầu trước khi sửa và quyết định theo yêu cầu mới nhất

| Quyết định | Mã và lý do |
| --- | --- |
| Giữ | `workspace.js` → `pipeline/api.mjs` → `story.mjs` → `story-media.mjs` → Timeline, worker và kiểm tra MP4. Đã có lưu revision, đọc lời và ZIP độc lập, cần chạy lại trên bản mới. |
| Gộp | `frontend/local/pipeline/story.js` đã hợp nhất đọc tiến độ. Cần gộp thao tác lặp khi một nguồn xuất hiện nhiều lần trong cùng gói. |
| Xóa | Loại đường thử Veo trước khi chốt bản này và gỡ quyền gọi AI của khách. Giữ lịch sử giao dịch, không đổi job đang dở. Giữ module cũ được Demo và URL cũ dùng. |
| Cần bổ sung | `backend/ai/story-gateway.mjs` và giao diện cần giữ Kling, kiểm soát quyền từng bước. Thiếu nghiệm thu một câu chuyện tiếng Việt 120 giây qua cả hai đầu ra và thay giọng, đo tốc độ trước và sau. |

### Mốc 14

Đã kiểm tra hai bản xuất của Chuyến đò của An. Thời gian đóng gói từ 2.778 xuống 475 ms cho ba nguồn lặp. Thay tiếng vẫn dùng đủ 30 clip. Xem [bảng đo và nghiệm thu](docs/development/PHASE13_4_TESTING.md). Hồi quy 16/16, các bộ Phase 10–13.4, Demo và Portfolio qua kiểm tra. Docker full-portfolio chạy tách mạng sau khi build bằng cache. PostgreSQL 17 tạm kiểm tra migration, phục hồi, sổ thử cũ và giao dịch AI giả. Không gọi dịch vụ AI thật, thử khóa cá nhân, mua dịch vụ hoặc phát hành Phase 14. Chưa đánh giá AI thật, chất lượng giọng người và tính nhất quán nhân vật.

Đã mở lại kho thử trong Chrome, tải xuống MP4 thứ hai cùng lời đọc và so sánh từng byte. Sau khi đổi kích thước và tải lại trang, cảnh 30 vẫn được chọn và chỉ một video được nạp. Hai MP4 và lời đọc trùng SHA-256 với mốc trước sửa. Cả 36 mục ZIP khớp sau khi chuẩn hóa mã cảnh và shot riêng của từng kho trong CSV. Xem `phase14-reopen-qa.log` và `comparison.log` trong thư mục bằng chứng.

### Mốc 13.4 và 13.4.1

- Đã có và đã kiểm tra ba mục, bốn bước, Ctrl+K, phục hồi, ZIP độc lập, launcher, worker, PostgreSQL, DPAPI giả và chặn gửi trùng. Mốc cũ đã gộp các launcher, đưa Compose vào docker/ và loại nhà cung cấp thừa.
- Đã sửa việc hủy dựng bị mất tiêu điểm khi nhận sự kiện, sai số cộng dồn khi ghép giọng, chữ trong ngoặc bị mất, công cụ ở gốc cũ và nhập lại clip từ output/ sau kiểm chủ dự án. Tái sử dụng bản sạch trong từng gói và hoãn nạp thẻ ngoài màn hình.
- Đã bổ sung xác minh riêng khi mất công cụ, thử không mất lời, khôi phục tải Kling, đối soát Veo cũ và hai bản 120 giây. Giữ sổ thử của nhánh công khai để kiểm tương thích với PostgreSQL tạm. Đã loại quyền cấp khóa qua IPC ở Portfolio Phase 14.
- Giữ nguyên AGENTS.md. Yêu cầu mới nhất chọn Kling AI thay cho Google Veo ở mục 6 của tệp All in One. Bản thử Veo đã được thay bằng Kling trước khi commit. Không đổi nhà cung cấp của tác vụ cũ.
- UI giờ giữ cảnh đang chọn trong vùng nhìn khi đổi kích thước và tải lại. Đã sửa bộ thử PNG từng hết thời gian chờ bằng cách đợi vẽ xong và kiểm đúng PNG 1440×1620. Kiểm tra hết hạn phiên ngay trên từng yêu cầu, kể cả trước lần quét định kỳ.

# Phase 13.4.5 · Trang Dự án trên Render

- Bản sửa cục bộ 13.4.5.2 sau `fa8e397`. Khi làm chậm phản hồi 500 ms, sự kiện SSE và bộ hẹn giờ từng phát 25 yêu cầu trạng thái đồng thời. Đã gộp về một yêu cầu, chỉ thử đọc lại khi nghẽn mạng. Chrome, Portfolio và launcher trên bản sao tạm đạt. Giữ nguyên worker, chưa đưa sửa đổi này lên Render.

- Sau khi triển khai `4a41e13`, kiểm tra trực tiếp thấy luồng sự kiện của thẻ mẫu đầu tiên dùng mã mở nhanh nên trả 404. Chuyển sang UUID dự án trong phiên và kiểm tra HTTP 200 cùng mã trên thanh địa chỉ. Blueprint ghi rõ giới hạn hiện hành là ba phiên.

- Từ `c57c47f`, thay trang vào xưởng bằng lưới Dự án của Local. Giữ đường dẫn cũ, chuyển giới thiệu và Demo sang `/showcase`. Trang đầu không chiếm suất worker. Mỗi khách tạo phiên riêng khi cần thao tác.
- Mẫu Tu tiên chỉ dùng ảnh bìa đã duyệt để công khai và nội dung mẫu mới. Năm thẻ Video mới có ID độc lập. Ba mục điều hướng, trang dự án và bốn bước dùng cùng mã với Local. Cài đặt có chung bố cục. Khách chỉ xem hạn mức, không lưu khóa hoặc gọi Kling.
- Kiểm tra trên bản sao tạm với Live tắt. Hồi quy 16/16, Chrome desktop và mobile, điều hướng từ thẻ sang Clip, kiểm tra ảnh trùng bản gốc, giới hạn và cô lập phiên, Demo, phase133, phase134-browser, phase1341, PostgreSQL 17 với OpenAI giả. Không dùng dịch vụ AI có phí.

# Phase 13.4.4 · Xưởng bốn bước trên Portfolio

Từ `4f33bdb`, đồng bộ giao diện Local lên GitHub và chuẩn bị triển khai [Render Free](docs/development/RENDER_DEPLOYMENT.md) theo yêu cầu. Dữ liệu, media riêng và thông tin xác thực Local nằm ngoài bản phát hành.

- Xưởng chính dùng chung giao diện bốn bước. Tải lời đọc, nhập clip, dựng ảnh tĩnh, tải CapCut và xuất MP4 qua worker. Khách không lưu khóa, không đổi model hay gọi Kling. Demo tiếp tục dùng Mock.
- Kịch bản và ảnh OpenAI cần xác nhận, khóa riêng trên máy chủ và sổ PostgreSQL. Mỗi phiên giữ tối đa 0,50 USD và toàn đợt 2 USD theo [dự toán](docs/architecture/BUDGET_CONTROL.md). Không đặt lại khi khởi động lại. Không thử API có phí. Không xác nhận hóa đơn thật bằng kết quả giả lập.
- Đạt kiểm tra cú pháp 100 tệp JS/MJS trong phạm vi phát hành, `npm test` 16/16, test:demo, phase1321, phase133, phase134, phase1341, phase134-browser, phase134-cloud và portfolio. Đã xem ảnh Chrome bước Clip và Cài đặt của khách. Docker Linux giới hạn 512 MiB đã thử mở phiên, MP4, gói CapCut và Demo tách biệt. `tests/portfolio-credit.mjs` đạt trên PostgreSQL 17 riêng qua loopback với HTTP giả, xác nhận một lần, tranh chấp giữa hai pool, mở lại, từ chối khi mất kết nối và khi hết hạn mức. Cần đối chiếu commit thực tế ở Render và cấu hình trong Cài đặt sau triển khai.

# Phase 13.4.3 · Chuyển bước Clip sang Kling AI

Nhánh `codex/phase-13-4`, bắt đầu từ `2949502`. Chỉ commit local, chờ duyệt trước khi push, merge hoặc deploy.

- Video mới dùng [Kling 3.0 trực tiếp](docs/architecture/MEDIA_AI_INTEGRATION_PLAN.md) từ ảnh đã duyệt, 720p, 3–15 giây, không tiếng. OpenAI tiếp tục xử lý kịch bản và ảnh. Khóa Kling có bản mã DPAPI riêng. Khi bật Live, xác nhận giá USD/giây của tài khoản hoặc để trống nếu chỉ tra cứu. Xem [Cài đặt](docs/user-guide/AI_CONNECTION_MANAGEMENT.md).
- Ghim giá và mã tác vụ, chặn gửi trùng kể cả sau khi đổi giá. Tra cứu theo yêu cầu, kiểm tra máy chủ tải và MP4 trước khi nhập. Giữ dự toán khi chưa rõ phí. Không chuyển mã Veo sang Kling. Tác vụ Veo cũ còn chờ được xử lý bằng nhập tệp và đối soát theo chứng từ. Không thay schema.
- Hồi quy đạt 16/16. Đã kiểm cú pháp 24 module, giao diện Chrome, launcher Windows, Demo, Portfolio, luồng biên kịch, ngân sách, phục hồi, media và [HTTP giả trên SQLite cùng PostgreSQL 17 tạm](docs/development/PHASE13_4_TESTING.md). Chưa thử khóa, hạn ngạch, giá trừ thực tế, máy chủ tải hay chất lượng clip của tài khoản thật.
- Chuyển máy chủ Local từ 13.4.2 sau khi xác minh hàng đợi trống, sao lưu SQLite cùng 78 tệp trong storage và demo, kiểm riêng 4 MP4 ở gốc output. Sau khi khởi động lại, health và ready đạt, Live tắt. Đối chiếu 32 bảng, 17 dự án đang hoạt động và 5 giao dịch UNKNOWN không thay đổi.

# Phase 13.4.2 · Lưu khóa Windows và kiểm tra kết nối

Nhánh `codex/phase-13-4`, bắt đầu từ `bc531c0`. Chỉ commit local, chờ duyệt trước khi push, merge hoặc deploy.

- Qua video, lưu khóa lần nữa làm mất trạng thái đã xác minh. Bấm Live trước khi kiểm tra trả nhầm thông báo hết Token. Nút kiểm tra thiếu phản hồi rõ khi chạy lại. Local đã phân biệt các trạng thái, báo tiến độ, kết quả và giờ kiểm tra cho từng nhóm. Giữ Live khi lưu lại cùng khóa. Đổi khóa cần kiểm tra và bật Live lại.
- [Lưu khóa](docs/user-guide/AI_CONNECTION_MANAGEMENT.md) ghi DPAPI CurrentUser trực tiếp. Phiên giữ tham chiếu, chỉ giải mã khi cần, tách quyền hình ảnh và không giữ khóa mới nếu ghi thất bại. Giữ định dạng kho Windows cũ, chặn tệp DPAPI và tệp tạm trong Git và Docker. Launcher phân biệt phiên 13.4.2 với 13.4.
- Windows và SQLite tạm, Chrome trên bảy kích thước, khóa giả và HTTP giới hạn ở loopback. Hồi quy 16/16 trong đợt sửa. Đã chạy lại phase031, phase04_1, phase131, phase132, phase1321, phase133, phase134-cloud, phase134-browser, phase1341, local-launch, portfolio và test:demo sau khi hoàn thiện luồng kết nối. Các bộ trên, phase134 và phase11 --media133 đều đạt. Kiểm tra 401, 403, 429, giới hạn, lưu trùng, đổi khóa, mở sau khởi động lại, quên trên máy, lỗi kho và không tự gửi lại. Ảnh thử trong output/phase1342 ngoài Git.
- Chuyển phiên Local sau khi kiểm tra hàng đợi trống và sao lưu SQLite. Phiên 13.4.2 trả health và ready, Cloud và Live tắt, hai giao dịch UNKNOWN giữ nguyên. Không đọc khóa người dùng hoặc gọi AI thật. Chưa xác minh số dư, quyền hay khả năng tạo nội dung của tài khoản. Không đổi schema, không kiểm thử PostgreSQL trong đợt sửa này.

# Phase 13.4.1 · Dọn kho mã và cấu trúc

Nhánh `codex/phase-13-4`, bắt đầu từ `61b0d95`. Chỉ làm tại máy, chờ người dùng duyệt trước khi push hoặc deploy. [Lịch sử đến Phase 13.4](docs/archive/PROGRESS_01_13_4.md) · [Lộ trình](ROADMAP.md)

- Dùng một launcher Windows. Hai binary trong tools/ nằm ngoài Git và Docker. Server và kiểm thử dùng chung cách tìm lệnh. [PostgreSQL thử nghiệm](docs/development/POSTGRESQL_SETUP.md) dùng Compose trong docker/.
- Bỏ giao diện kiểm thử văn bản đã thay thế và Windows Speech. Giữ đối soát khi Live tắt, xác nhận chi phí, giọng ngoài, phụ đề, FFmpeg và bộ tư liệu CapCut. Lịch sử nhà cung cấp cũ chỉ phục vụ tương thích. Không đổi schema hay xóa các trang mà Portfolio và Mock đang dùng.
- Đã chuyển tài liệu theo [mục lục](docs/README.md). Giữ pg 8.23.1 cho PostgreSQL. Xóa 13 bản FFmpeg trùng và 72 tín hiệu kiểm thử đã tái tạo khớp SHA-256 trong output. Giữ kho thử có SQLite, backup, bằng chứng cũ, video chưa rõ nguồn và toàn bộ examples.
- [Phạm vi và kết quả kiểm thử](docs/development/CLEANUP.md) gồm hồi quy, Chrome, CMD, Docker, SQLite và PostgreSQL tạm. Chỉ dùng Mock hoặc HTTP giả. Không xác minh tài khoản, chi phí hoặc chất lượng AI thật.
- Hồi quy đạt 16/16. Đã kiểm cú pháp 191 module, phân tích 16 tệp CSS và kiểm tra 539 liên kết nội bộ. Docker Demo và Portfolio trả 200 ở health và ready. Kết quả chi tiết, kiểm kê và danh sách tệp đã xóa nằm tại output/phase1341 trên máy, ngoài Git.
