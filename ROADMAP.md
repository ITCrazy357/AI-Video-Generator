# Lộ trình Khung Hình

Khung Hình phục vụ hai mục đích. Local Mode là công cụ sản xuất video cá nhân. Demo Mode là portfolio cho phép thử trực tiếp trong trình duyệt bằng dữ liệu mẫu.

| Phase | Phạm vi |
| --- | --- |
| 01–09 | Các chức năng sản xuất video từ dự án, kịch bản, tài sản, storyboard, pipeline, QC và Timeline tới âm thanh, lồng tiếng và phụ đề. Chi tiết từng lượt trong [PROGRESS](docs/archive/PROGRESS_01_13_4.md). |
| 09.1 | Database abstraction, PostgreSQL, Docker và cấu hình môi trường. Đã kiểm thử cục bộ. |
| 09.2 | Local Production Mode và Portfolio Demo Mode. |
| 09.3 | Đã triển khai [Portfolio Demo](https://khung-hinh-portfolio.onrender.com/) trên Render Free từ GitHub. |
| 09.4 | Đã kiểm tra bản Demo trực tuyến. Bổ sung bài kiểm tra sau deploy, tối ưu tải Dashboard và điều hướng Storyboard. Xem [kết quả và giới hạn](docs/archive/PROGRESS_01_13_4.md). |
| 09.4.2 | Dùng chung giao diện xưởng cho chỉnh sửa và Demo, tách dữ liệu và quyền AI, bổ sung tạo kịch bản thủ công. |
| 10 | Đã triển khai [xuất MP4 nâng cao tại Local](docs/architecture/TIMELINE_RENDER.md). Đã thử CPU, còn kiểm GPU trên thiết bị thực. |
| 11 | Xưởng sản xuất tự động với Brief, 22 công đoạn, phục hồi và xuất video cục bộ. Theo dõi phạm vi nghiệm thu trong [kiểm thử Phase 11](docs/archive/PHASE11_TESTING.md). |
| 11.11 | Ổn định đầu vào, ETA, quản lý tài nguyên, recovery, kiểm tải và tối ưu database. Xem [bằng chứng kiểm thử](docs/archive/PHASE11_TESTING.md) và [phạm vi còn mở](docs/archive/TECHNICAL_DEBT.md). |
| 12 | Thiết kế lại không gian xưởng, Dashboard, Xưởng tự động, Timeline và Portfolio. [Bàn giao và phạm vi nghiệm thu](docs/archive/PHASE12_HANDOFF.md). |
| 13.1 | Nền tảng provider, catalog model, định tuyến, dự toán, ngân sách và sổ đối soát. Bàn giao Local/Mock, Live giữ tắt. [Phạm vi](docs/archive/PHASE13_1_HANDOFF.md) |
| 13.2 | Gateway Text AI có dự toán và xác nhận, kiểm thử tài khoản thủ công, ngữ cảnh chương cảnh và Pipeline kết hợp. Nghiệm thu bằng tài khoản thật còn chờ. [Bàn giao](docs/archive/PHASE13_2_HANDOFF.md) |
| 13.2.1 | Giữ ngân sách và nhận quyền gửi trong cùng transaction, phục hồi sau gián đoạn, [đối soát khi mất mã](docs/architecture/BILLING_RECONCILIATION.md) và phân biệt trạng thái model theo phiên. |
| 13.3 | [Kết nối Local, bảo vệ khóa và trải nghiệm Text AI](docs/user-guide/AI_CONNECTION_MANAGEMENT.md). [Bằng chứng ngoại tuyến](docs/archive/PHASE13_3_TESTING.md). |
| 13.4 | [Bốn bước trên Windows](docs/user-guide/USER_FLOWS.md), OpenAI trực tiếp và Veo, giọng ngoài, FFmpeg hoặc CapCut độc lập. [Kiểm thử](docs/development/PHASE13_4_TESTING.md) và [giới hạn tài khoản thật](docs/architecture/MEDIA_AI_INTEGRATION_PLAN.md). |
| 13.4.1 | Thu gọn mã và tài liệu, một launcher, bộ công cụ media dùng chung. [Kết quả kiểm tra](PROGRESS.md). |
| 13.4.2 | [Lưu khóa trên Windows và kiểm tra OpenAI](docs/user-guide/AI_CONNECTION_MANAGEMENT.md). Hiển thị tiến độ, phân biệt thiếu xác minh với hết hạn mức và giữ Live khi lưu lại cùng khóa. |
| 13.4.3 | Kling AI cho bước Clip ở nhánh 13.4. Khóa riêng, xác nhận giá theo phiên, theo dõi tác vụ và giữ lịch sử Veo. |
| 13.4.4 | [Portfolio bốn bước](docs/user-guide/PORTFOLIO_GUIDE.md), FFmpeg, OpenAI có trần theo phiên và toàn đợt. Demo dùng Mock. |
| 13.4.5 | Trang Dự án và bốn bước dùng chung giao diện Local, sáu thẻ mẫu theo phiên và Cài đặt theo quyền. |
| 14 | [Nghiệm thu cục bộ](docs/development/PHASE13_4_TESTING.md). OpenAI và Kling AI, Portfolio hỗ trợ OpenAI có hạn mức và Demo dùng Mock. Giữ bản 13.4 độc lập. |
| 14.1.1 | Chẩn đoán cấu hình OpenAI trên Render và bổ sung thùng rác để khôi phục dự án. |
| 14.1.2 | Hiện tác vụ AI đang chờ, cho sửa hoặc bỏ cảnh trống trước khi duyệt và dùng chung hạn mức 2 USD cho mọi phiên Portfolio. |

Từ Phase 04 tới hết Phase 12, tiếp tục hoàn thiện chức năng offline, giữ Live tắt, dùng Mock rõ nhãn và không yêu cầu key hay model. Phase 13 mới đánh giá lựa chọn provider thật khi người dùng yêu cầu.

