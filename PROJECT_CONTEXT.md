# Khung Hình

## Mục tiêu

Tạo video nhiều thể loại từ ý tưởng người dùng hoặc đề xuất AI. Người dùng có thể duyệt kịch bản, hồ sơ nhân vật và bối cảnh, storyboard, prompt hình ảnh và chuyển động, rồi sửa và dựng lại từng cảnh. Đích cuối là phim có kiểm tra liên tục giữa các cảnh, âm thanh, lồng tiếng và phụ đề.

## Phase 03 • Xưởng biên kịch

Từ trang chủ, chọn dự án đang làm và mở Xưởng biên kịch. studio.html, studio.js và studio.css là giao diện riêng dùng cùng SQLite và rev. Cảnh nội dung có ID và độ dài độc lập với các clip. Không tạo hoặc đổi video khi sửa văn bản. Bản duyệt giữ trong lịch sử. Mẫu Tiếng rao cuối phố nằm ở examples/ và trong thư viện cục bộ.

Schema SQLite v2, scripts.doc.studio lưu yêu cầu sáng tạo, ý tưởng, dàn ý, kịch bản, đánh giá, khóa, cấu hình và kết quả từng bước. usage_logs lưu cả tác vụ video cũ lẫn lượt văn bản. Có sao lưu trước khi nâng cấp từ v1. Dùng Node.js 22.23.2 đã kiểm chứng.

Mặc định MockTextProvider. OpenAITextProvider và OpenRouterTextProvider được triển khai theo tài liệu, chỉ thử payload và chặn gọi thật. Không có ảnh, video AI mới hoặc hồ sơ nhân vật Phase 04. Đọc docs/SCRIPT_WORKFLOW.md, SCRIPT_SCHEMA.md, AI_PROVIDERS.md, PROMPT_MANAGEMENT.md, COST_MANAGEMENT.md trước thay đổi tiếp theo.
