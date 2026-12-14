# Lộ trình Khung Hình

Phase 01–09 đã triển khai lõi ngoại tuyến theo phạm vi từng giai đoạn. Phase 09.1 chuẩn bị hạ tầng cục bộ. Phase 09.2 và các mốc sau là lộ trình theo thứ tự phụ thuộc. Mỗi mốc giữ luồng tự soạn và bộ kiểm thử cục bộ.

| Phase | Phạm vi | Tiêu chí hoàn thành |
| --- | --- | --- |
| 01 | Xác minh nền tảng Windows | Chạy launcher, health, quản lý dự án, JSON, SRT và ghép ba clip đúng 12 giây |
| 02 | Độ bền dữ liệu dự án (đã hoàn thành) | SQLite, migration, CRUD, lịch sử, autosave có kiểm tra rev, job mock bền vững, kiểm tra thiếu media, phục hồi backup sang ID mới |
| 03 | Ý tưởng và kịch bản (đã kiểm thử mock) | Tách cấu hình nhà cung cấp, kiểm tra cấu trúc phản hồi và cho duyệt kịch bản trước khi chia cảnh. Kiểm thử ngoại tuyến cho phản hồi lỗi, rỗng và sai định dạng |
| 03.1 | Kết nối AI văn bản (đã thử HTTP giả) | Khóa phiên, kiểm tra quyền, bật Live thủ công, giới hạn chi phí, hủy, xử lý lỗi, bộ thử 7 bài. Chưa thử trả phí. |
| 04 | Character, Environment và Prop Management | Thư viện 5 loại, ảnh, liên kết cảnh, kiểm tra metadata, prompt và phục hồi. Đã kiểm thử offline |
| 04.1 | Centralized AI API Configuration and Access Control | Đã kiểm thử ngoại tuyến. Quản lý API độc lập, guard hai lớp, cấu hình theo nhóm, chỉ mô phỏng khi chủ động chọn |
| 05 | Storyboard và Shot Planning | Đã chạy local, duyệt theo phiên bản, Canvas, prompt, dự toán, manifest 1.0 và xuất animatic FFmpeg. Xem [hướng dẫn](docs/STORYBOARD.md) |
| 06 | Video Generation Pipeline | Đã chạy Local FFmpeg, Manual Import và Mock với SQLite, take, frame-accurate trim, Rough Cut và Video Assembly Manifest. Xem [Sản xuất video](docs/VIDEO_GENERATION.md) |
| 07 | Visual Consistency và Quality Control | Giải mã, lấy mẫu, so metadata, bằng chứng, duyệt, sửa theo take và bàn giao. Vision có Mock riêng. Xem [Kiểm tra chất lượng](docs/QUALITY_CONTROL.md) |
| 07.1 | Tái cấu trúc | Tách HTTP, SSE và cấu hình worker. Sao lưu và chạy 12 bộ hồi quy trước Phase 08 |
| 08 | Professional Timeline Editor | Bàn giao take và QC, nhiều track, trim, sắp xếp, dissolve, undo/redo, lịch sử, phụ đề và MP4 FFmpeg |
| 09 | Audio, Voice, Dubbing & Subtitles | Mix và thu/take cục bộ, Windows Speech, WAV nhóm, phụ đề SRT/VTT, timeline FPS phân số, bàn giao Audio Mix Manifest. [Hướng dẫn](docs/AUDIO_WORKSPACE.md) |
| 09.1 | Production Readiness & Database Migration | Audit Windows/Render, cấu hình môi trường, Docker, SQLite/PostgreSQL, migration có checksum và rollback. [Audit](docs/PRODUCTION_READINESS.md) |
| 09.2 | Xác thực và quyền sở hữu | Cách ly dữ liệu theo tài khoản và kiểm quyền API, media, SSE, job. |
| 10 | Rendering và Export | Cấu hình xuất, render FFmpeg, kiểm tra kết quả |
| 11 | End-to-end Automation | Pipeline từ ý tưởng đến xuất, checkpoint và phục hồi |
| 12 | UI/UX và Performance Optimization | Đo hiệu năng, tối ưu thư viện lớn và trải nghiệm đa thiết bị |
| 13 | Real AI Provider Integration, Benchmarking và Production Validation | So sánh cloud và local, quyền riêng tư, chi phí, chất lượng, độ ổn định và kiểm chứng production khi được phép |

Hoàn thiện hệ thống trước khi chọn model thật. Từ Phase 04 đến hết Phase 12 không yêu cầu hoặc tìm API key, không kết nối AI thật, không bật Live, không nạp tiền, không tải model. Xử lý cục bộ những gì có thể. Mỗi tính năng AI mới phải có Mock Provider ghi nhãn rõ và interface trung lập cho cloud và local. Hoãn lựa chọn, benchmark và xác minh nhà cung cấp thật đến Phase 13.

