# Phase 07.1 • Tổ chức lại ứng dụng

## Kiến trúc hiện tại

| Phạm vi | Thành phần | Dữ liệu sở hữu |
| --- | --- | --- |
| Khởi động | Mo-ung-dung.cmd, app.mjs, backend/config.mjs | Port loopback, KH_HOME, phiên bản Node/FFmpeg |
| HTTP | backend/http, backend/controllers.mjs | Origin, phiên trình duyệt, giới hạn dữ liệu vào, định tuyến, tệp công khai |
| Dự án và kịch bản | repository, services, text, studio, prompts | Project, script revision, cảnh cũ, nhật ký lượt |
| Thư viện và storyboard | library, images, board-store, storyboard, planning, production | Phiên bản hồ sơ, ảnh, các board, shot và manifest |
| Sản xuất | video-plan, video-queue, video-production, video-providers, video-media | Batch, lease, nhập clip, take và bản ghép |
| Kiểm tra chất lượng | quality, quality-analysis, quality-metrics, quality-queue | Lượt kiểm tra, bằng chứng, preset và quyết định duyệt |
| Lưu trữ và phục hồi | database, migrations, storage, recovery, video-recovery, quality-recovery | SQLite WAL, media bất biến, snapshot, backup |
| Giao diện | HTML, CSS, JavaScript modules | Page state, preview, thao tác và hiển thị kết quả |
| Kiểm thử | tests, demo, examples | Kho tạm, fixture, báo cáo và mẫu theo phase |

Các giao diện dùng chung Node HTTP, SQLite và FFmpeg. Trước Phase 07.1, app.mjs tự xử lý cả startup, JSON, hình, media Range, cookie, SSE và dispatch. Kênh SSE là trách nhiệm của hàng đợi video dù QC cũng phát sự kiện. Hai scheduler có cùng quy ước lease và giới hạn công việc nhưng khai báo ở các vị trí riêng.

## Thay đổi và tương thích

- app.mjs giữ entrypoint và vòng đời tiến trình. backend/http tách xử lý request, danh sách công khai và luồng tệp.
- backend/project-events.mjs quản lý đăng ký theo dự án. Render và QC dùng chung sự kiện hiện có. Đường dẫn /production-events/PROJECT vẫn dùng được.
- backend/worker-runtime.mjs giữ hằng số lease, heartbeat, giới hạn tiến trình và bộ hẹn giờ. Mỗi queue vẫn sở hữu SQLite claim, phục hồi và trạng thái riêng.
- Health lấy schema từ danh sách migration. Phase 07.1 giữ schema 6. Launcher, endpoint, tệp HTML chính và cấu trúc kho giữ tương thích.
- Range và HEAD của media được kiểm tra riêng. Upload, provider, phục hồi, quyền AI và FFmpeg tiếp tục dùng hợp đồng cũ.

## Sao lưu và kiểm thử

Trước chỉnh mã, dùng SQLite backup API để lấy snapshot nhất quán gồm cả giao dịch đã commit trong WAL. Source và media/lịch sử có hai archive riêng. Mỗi tệp có SHA-256 trong manifest. Kiểm tra toàn vẹn, FK và từng hàng theo cột của 21 bảng.

Archive ở data/backups/pre-phase07.1-2026-12-14-9f4f8be5. Để phục hồi, kiểm tra SHA, giải nén source và media vào thư mục trống, đặt khung.sqlite dưới data, rồi khởi động ở kho và cổng thử.

tests/regression.mjs chạy danh sách Phase 01–07, gồm bài media, điều khiển QC và bài ranh giới HTTP mới. Không chạy script Live. Khi cần bảo toàn ảnh và bản mẫu hiện tại, chạy trên bản sao mã nguồn có các fixture demo và examples.
