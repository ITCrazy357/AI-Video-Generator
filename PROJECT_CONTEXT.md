# Khung Hình · Bối cảnh hiện tại

Khung Hình là xưởng video cá nhân trên Windows và portfolio kỹ thuật backend. Chạy [Mo-ung-dung.cmd](Mo-ung-dung.cmd) với Node.js từ 22.16. Máy chủ Local dùng loopback, mặc định cổng 4287 qua launcher Phase 14. Không cần tài khoản hoặc khóa cho quy trình nhập tệp. Xem [hướng dẫn](docs/user-guide/USER_FLOWS.md).

## Luồng chính

Từ bản 14.1.2, xưởng báo tiến độ trong lúc chờ AI và chỉ rõ cảnh trống để người dùng sửa hoặc bỏ trước khi duyệt.

Thùng rác dùng lại trạng thái DELETED và thao tác restore. Dự án đã xóa vẫn giữ media trong kho ban đầu. Trên Portfolio, /health khi chưa mở phiên trả mã trialStatus để phân biệt cấu hình chưa đủ với số dư đã hết.

- Local có **Dự án**, **Tạo video** và **Cài đặt**. Bốn bước là kịch bản, hình ảnh, clip, lồng tiếng và xuất. Giữ ảnh duyệt, từng take, lời đọc theo vai, âm thanh ngoài, nhạc, SRT/VTT và tùy chọn tiếng gốc. CapCut độc lập với MP4.
- OpenAI trực tiếp cho văn bản và ảnh. Nút **Lưu khóa** mã hóa bằng Windows DPAPI ngoài dự án. Phiên giữ tham chiếu, cần mở lại khóa sau khi khởi động. Kling AI trực tiếp cho video, dùng khóa riêng và đơn giá đã xác nhận theo phiên. [Cloud và Live](docs/user-guide/AI_CONNECTION_MANAGEMENT.md) tắt khi mở. Kiểm tra từng quyền và xác nhận dự toán trước mỗi lần gửi. Chưa kiểm tài khoản thật.
- Portfolio Phase 14 chỉ mở OpenAI cho kịch bản và hình ảnh khi máy chủ có khóa tài trợ và kết nối được sổ PostgreSQL. Tất cả phiên và dự án dùng chung trần dự toán 2 USD toàn đợt. Khách không được lưu khóa hoặc dùng Kling. Demo chỉ dùng Mock.

Trang chủ Portfolio và liên kết cũ `/portfolio` mở Dự án gần đây. Sáu thẻ mẫu dùng [danh sách công khai](shared/portfolio-starters.mjs) và một ảnh bìa được phép xuất bản. Khi mở dự án hoặc Cài đặt, máy chủ tạo bản riêng trong kho tạm. Các mã mẫu chỉ dùng để mở, mỗi bản lưu nhận UUID riêng. Trang giới thiệu và Demo ở `/showcase`, có thể mở qua Ctrl+K.

## Bản đồ mã

| Điểm vào | Trách nhiệm |
| --- | --- |
| `app.mjs`, `backend/config.mjs`, `backend/http/` | Chọn chế độ, khởi động, định tuyến, allowlist tài nguyên và SSE |
| `frontend/local/pipeline/` | workspace.js điều hướng, projects.js quản lý dự án, story.js biên tập, connections.js cấu hình và đối soát |
| `shared/story.mjs`, `backend/pipeline/story*.mjs` | Chuyển đổi dự án cũ, lưu bốn bước, duyệt nguồn, đóng gói và dựng |
| `backend/access.mjs`, `backend/ai/`, `shared/ai-contract.mjs` | Quyền, giá, dự toán, giữ ngân sách, xác nhận và sổ giao dịch |
| `backend/media-tools.mjs` | Ưu tiên cấu hình từng lệnh, tiếp đến tools/ trên Windows, cuối cùng PATH |
| `backend/repository.mjs`, `backend/db/`, `backend/recovery.mjs` | Revision, SQLite 10 hoặc PostgreSQL 006 và khôi phục |

Bốn bước nằm ở `scripts.doc.story`. Giữ nguyên schema và bản cũ khi đọc. `KH_HOME` chứa dữ liệu và media. Kho khóa Windows tách riêng. Không kiểm thử trên thư viện cá nhân.

Xem [quy tắc](AGENTS.md), [tiến độ](PROGRESS.md), [kiểm thử](docs/development/CLEANUP.md), [mục lục](docs/README.md) và [bối cảnh các phase trước](docs/archive/CONTEXT_01_13_4.md).
