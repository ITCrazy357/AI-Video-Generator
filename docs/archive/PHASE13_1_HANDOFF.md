# Bàn giao Phase 13.1

Mở Quản lý AI ở đầu trang Local. Các tab Tổng quan, Nhà cung cấp, Danh sách model, Cấu hình theo tác vụ, Ngân sách, Dự toán, Lịch sử và Nhật ký lỗi dùng giao diện hổ phách Phase 12. Một dự án kiểm thử riêng đã chạy pipeline Mock hoàn chỉnh. MP4 12 giây đã giải mã 288 frame ở 24 fps, với chi phí API 0.

| Hạng mục | Hiện trạng |
| --- | --- |
| Provider | OpenRouter và OpenAI giữ adapter văn bản cũ, Live tắt. FFmpeg, Windows Speech và Mock tiếp tục chạy cục bộ. Google, Anthropic, BytePlus, Kling, MiniMax, Wan và ElevenLabs ở mức tài liệu/danh mục với giới hạn công bố riêng. |
| Model | Có định danh theo đường truy cập và lựa chọn tác vụ/shot/dự án/nhóm/ứng dụng. Pipeline ghim snapshot. Các mode được tách rõ. |
| Chi phí | Báo giá công khai và fixture có nhãn riêng, dự toán, ngân sách theo phạm vi, lịch sử và trạng thái đối soát. Gọi mạng thử chỉ dùng HTTP giả trên loopback. |
| Dữ liệu | SQLite 010 và PostgreSQL 006 thêm bảng; dữ liệu SQLite gốc được bảo toàn. Nguồn và bản sao SQLite online được lưu cục bộ trước khi sửa. |
| Giới hạn | Giá toàn phần và quyền tài khoản Cloud còn phải xác minh. Chưa có adapter media Cloud, refresh catalog qua mạng, tự động đối soát provider hay benchmark xếp hạng model. |

Folder cục bộ `output/phase131/evidence/` chứa ảnh, MP4, checksum và dự toán. Mở lại server test bằng `KH_HOME` trong `handoff.json`, trên loopback với Live tắt. Khi thử hợp đồng Cloud trong phase tiếp theo, xác minh tài khoản, pricing và idempotency trước rồi mở từng capability. [Kiểm thử](PHASE13_1_TESTING.md) · [Nguồn giá và ứng viên](AI_PROVIDER_RESEARCH.md) · [Phương án video 5 phút](COST_ESTIMATOR.md)
