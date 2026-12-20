# Kiến trúc xưởng sản xuất tự động

## Kiểm kê Phase 11.1

| Chức năng | Module và API | Đầu vào | Đầu ra | Tích hợp |
| --- | --- | --- | --- | --- |
| Dự án và bản sao | repository, recovery · /create, /backup, /recover | Dự án, revision | SQLite, manifest, bản sao | Giữ kho cũ, bổ sung dữ liệu lần chạy |
| Biên kịch và quyền AI | text/workflow, access · /studio, /access | Brief, quyền theo phiên | Kịch bản, ý tưởng, nhật ký | Gọi nội bộ, Mock chọn rõ ràng |
| Tiền kỳ | library, storyboard, planning · /library, /board | Bản duyệt, ảnh, hồ sơ | Tài sản, shot và prompt | Trích xuất cấu trúc và lập shot theo frame |
| Clip và QC | video-production, quality · /production, /quality | Manifest, take, clip nhập | Batch, take và kết quả QC | Giữ hàng đợi và quyết định duyệt |
| Hậu kỳ | timeline, audio · /timeline, /audio | Shot, media, track | Revision, WAV, SRT, MP4 | Tạo bản dựng qua dịch vụ hiện có |
| Xuất và bàn giao | timeline-render, video-package | Revision, cấu hình, checksum | MP4 xác minh, ZIP | Báo cáo và manifest theo lần chạy |
| Theo dõi | project-events, worker-runtime | Sự kiện dự án | SSE, heartbeat | Nhận trạng thái từ một API |

## Ranh giới điều phối

`shared/pipeline.mjs` định nghĩa đồ thị, trạng thái và preset dùng chung. `backend/pipeline/` lưu Brief, điều phối checkpoint và kết nối các dịch vụ. `frontend/local/pipeline/` đọc snapshot của lần sản xuất và mở trình chỉnh sửa có sẵn. Quan hệ dữ liệu và phiên bản schema xem trong [Database](DATABASE.md).

Khi tạo run, cùng một token và đầu vào trả một ID. Giao dịch ghi run, 22 công đoạn và sự kiện ban đầu. Khi chạy, worker chỉ giữ lease của một công đoạn điều phối trên mỗi tiến trình. Các hàng đợi con vẫn dùng giới hạn FFmpeg, retry và cơ chế phục hồi của module chủ quản. Chỉ công bố trạng thái sau khi transaction đã commit.

Một tác vụ chưa rõ kết quả vào UNKNOWN và cần đối soát trước khi tiếp tục. Tạo lại công đoạn dùng generation mới. Các tệp hợp lệ của lượt trước được giữ và được tái sử dụng khi checksum cùng fingerprint phù hợp. Các thao tác ghi âm thanh, duyệt dữ liệu và chọn take tuân theo ràng buộc của module gốc.

Khi ZIP Local tự động vượt 240 MiB vì nhiều WAV riêng, hệ thống giữ bản phối tổng trong ZIP, liệt kê các tệp ngoài gói ở mục bàn giao và trường `excluded` trong manifest. Các tệp vẫn ở kho gốc. Nếu phần còn lại vẫn vượt trần, bước đóng gói báo lỗi. Không cắt bớt gói tùy chọn hoặc Portfolio. Gói có Text Cloud chưa xác nhận tổng hóa đơn để `actualApi` là null.

Tài liệu chi tiết gồm [luồng pipeline](PIPELINE_DEPENDENCIES.md), [máy trạng thái](PIPELINE_STATE_MACHINE.md), [sao lưu và phục hồi](PIPELINE_RECOVERY.md) và [đo kiểm](../archive/PHASE11_TESTING.md).
