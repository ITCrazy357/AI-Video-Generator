# Kiến trúc AI Provider

Xem [phạm vi Cloud hiện hành](AI_CONNECTION_MANAGEMENT.md) và [kế hoạch từng adapter media](MEDIA_AI_INTEGRATION_PLAN.md). Chỉ hiển thị quyền model cho đúng nhóm, provider và model vừa kiểm tra. Một model trong catalog có thể vẫn thiếu adapter hoặc giá.

UI của Phase 12 gọi `POST /ai-settings` và route nghiệp vụ hiện có. Backend lấy quyền qua Phase 04.1 trước khi thực thi, phân giải model từ registry rồi chuyển cho adapter tương ứng. Gateway nội bộ chịu trách nhiệm giữ ngân sách, gửi yêu cầu duy nhất và ghi trạng thái đối soát. Cấu hình môi trường Local/Portfolio và chế độ thực thi `MOCK`/`LOCAL`/`CLOUD` là hai trục độc lập.

| Nhóm | Trước Phase 13.1 | Sau Phase 13.1 |
| --- | --- | --- |
| Text | Mock, OpenRouter và OpenAI qua adapter Phase 03.1 | Giữ hợp đồng tương thích, gọi adapter qua Gateway. Tuyến media Cloud và tuyến chi phí Cloud mới vẫn khóa. |
| Image | Canvas Mock và nhập ảnh thủ công | Đăng ký capability và định tuyến. Adapter Cloud dành cho phase sau. |
| Video | Clip FFmpeg Mock, FFmpeg cục bộ và nhập file | Pipeline ghi model và đầu ra theo công đoạn. Các provider video Cloud ở mức danh mục. |
| Voice | Windows Speech, giọng thử Mock và nhập WAV | Chọn model cho tạo giọng trong Pipeline. ElevenLabs ở mức danh mục. |
| Vision | QC cục bộ và Vision Mock | Giữ nguồn và kết luận riêng. Đăng ký capability để hiển thị và dự toán. |
| Music, SFX và lip-sync | Media cục bộ, nhập âm thanh và các tính năng chưa triển khai | Có định danh tác vụ và đơn vị dự toán. Adapter AI và luồng thực thi riêng chưa triển khai. |

Nhóm có adapter chỉ công bố capability thực sự hỗ trợ. Lỗi phân biệt quyền, model, capability, adapter, ngân sách và trạng thái thực thi. Mọi kết quả QC hoặc nội dung Mock giữ nguyên nhãn nguồn. [Gateway](AI_PROVIDER_GATEWAY.md) · [Capability](MODEL_CAPABILITIES.md) · [Pipeline](PIPELINE_ARCHITECTURE.md)
