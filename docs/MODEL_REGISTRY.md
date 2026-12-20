# Model Registry

`backend/ai/registry.mjs` dùng định danh ổn định gắn với đường truy cập. `openrouter:openai/gpt-4.1-mini` và `openai:gpt-4.1-mini` có lifecycle riêng. Catalog đóng gói cùng source, có version, ngày đối chiếu và nguồn công khai, dùng được ngoại tuyến. API công bố `OFFLINE_SNAPSHOT`. Một cơ chế tải catalog trong tương lai có thể xác thực bản mới rồi thay snapshot nguyên tử, giữ bản cũ khi lỗi hoặc mất mạng. Phase này chưa tự refresh.

Provider, upstream và định danh ở provider được lưu riêng. Các trường gồm nhóm, capability, dạng đầu vào/ra, giới hạn, hỗ trợ job bất đồng bộ, nguồn giá và tình trạng xác minh. Metadata thiếu hiển thị là chưa xác minh. `PUBLIC_DOCS` xác nhận thông tin công khai. `UNVERIFIED`, `NOT_CONFIGURED`, `DEPRECATED` và `UNAVAILABLE` mô tả tình trạng model hoặc truy cập. Quyền tài khoản phải đi qua Phase 04.1. [Nghiên cứu nhà cung cấp](AI_PROVIDER_RESEARCH.md)

Màn hình danh mục hỗ trợ tìm kiếm, lọc capability và độ phân giải, phân biệt giá, mở chi tiết và so sánh. Tính năng xem bảng giá dùng snapshot công khai có version hoặc fixture có nhãn. Demo Portfolio chỉ công bố danh mục Mock của phiên.

Từ Phase 13.2.1, danh sách phân biệt model chỉ có tài liệu, model có adapter, kết nối đúng model đã kiểm tra và model đã tạo nội dung thành công trong phiên. Chỉ đánh dấu bước cuối sau khi lưu revision thành công. Ngắt kết nối hoặc kiểm tra lại sẽ tạo trạng thái phiên mới. Chất lượng nội dung và mức phí thật vẫn cần nghiệm thu riêng.
