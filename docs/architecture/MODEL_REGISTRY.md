# Model Registry

`backend/ai/registry.mjs` dùng định danh ổn định gắn với đường truy cập. Kết nối Local hiện hành chỉ gồm OpenAI và Google Veo. [Hợp đồng từng tác vụ](MEDIA_AI_INTEGRATION_PLAN.md). Catalog đóng gói cùng source, có version, ngày đối chiếu và nguồn công khai, dùng được ngoại tuyến. API công bố `OFFLINE_SNAPSHOT`. Một cơ chế tải catalog trong tương lai có thể xác thực bản mới rồi thay snapshot nguyên tử, giữ bản cũ khi lỗi hoặc mất mạng. Phase này chưa tự refresh.

Provider, upstream và định danh ở provider được lưu riêng. Các trường gồm nhóm, capability, dạng đầu vào/ra, giới hạn, hỗ trợ job bất đồng bộ, nguồn giá và tình trạng xác minh. Metadata thiếu hiển thị là chưa xác minh. `PUBLIC_DOCS` xác nhận thông tin công khai. `UNVERIFIED`, `NOT_CONFIGURED`, `DEPRECATED` và `UNAVAILABLE` mô tả tình trạng model hoặc truy cập. Quyền tài khoản phải đi qua Phase 04.1. [Nghiên cứu nhà cung cấp](../archive/AI_PROVIDER_RESEARCH.md)

Cài đặt Local dùng một model mặc định cho từng tác vụ. Các giao diện danh mục cũ thuộc luồng Mock và kiểm thử. Định danh cũ lưu trong sổ phí được giữ nguyên.

Từ Phase 13.2.1, danh sách phân biệt model chỉ có tài liệu, model có adapter, kết nối đúng model đã kiểm tra và model đã tạo nội dung thành công trong phiên. Chỉ đánh dấu bước cuối sau khi lưu revision thành công. Ngắt kết nối hoặc kiểm tra lại sẽ tạo trạng thái phiên mới. Chất lượng nội dung và mức phí thật vẫn cần nghiệm thu riêng.
