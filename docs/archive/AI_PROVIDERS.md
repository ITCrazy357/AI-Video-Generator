> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Veo](../architecture/MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# AI văn bản • Phase 03.1

- MockTextProvider dùng fixture-v1, dữ liệu minh họa tiếng Việt và số liệu mô phỏng.
- OpenRouterTextProvider ưu tiên openai/gpt-4.1-mini, POST https://openrouter.ai/api/v1/chat/completions.
- OpenAITextProvider trực tiếp dùng gpt-4.1-mini, POST https://api.openai.com/v1/chat/completions. Kiểm tra quyền bằng GET /v1/models/gpt-4.1-mini. Không dùng API quản trị để đọc chi phí.
- backend/providers.mjs giữ các adapter riêng. backend/config.mjs khóa nhánh video thật. Mock clip và FFmpeg của Phase 01–02 vẫn hoạt động. Chưa có AI ảnh.

## Đối chiếu tài liệu công khai

[Model](https://openrouter.ai/openai/gpt-4.1-mini) và [danh sách endpoint](https://openrouter.ai/api/v1/models/openai/gpt-4.1-mini/endpoints) xác nhận model có Structured Outputs. Backend đối chiếu [danh mục theo tài khoản](https://openrouter.ai/docs/api-reference/models) qua GET /models/user. Nếu thiếu, tra /models để phân biệt tên sai với quyền bị giới hạn. Kiểm tra cả structured_outputs và response_format. Không đọc endpoint riêng lẻ để suy ra quyền của người dùng.

GET [/key](https://openrouter.ai/docs/api/api-reference/api-keys/get-current-api-key) xác thực và đọc hạn mức khóa. GET [/credits](https://openrouter.ai/docs/api/api-reference/credits/get-remaining-credits) tùy quyền để lấy tổng tín dụng trừ đã dùng. Kiểm tra không gửi Chat Completions.

Theo [Structured Outputs](https://openrouter.ai/docs/guides/features/structured-outputs), gửi response_format type json_schema, strict=true, provider.require_parameters=true. Chỉ gửi một model, không có danh sách fallback. Dùng max_completion_tokens nếu model công bố, còn lại max_tokens cho OpenRouter. Chỉ truyền temperature khi được hỗ trợ. Các dịch vụ phía sau cùng model có thể khác nhau. Khi có lỗi, đọc mã và [Retry-After](https://openrouter.ai/docs/api/reference/errors-and-debugging), không in body provider.

## Kiểm chứng

Chỉ kiểm tra ngoại tuyến bằng HTTP giả và hợp đồng JSON. Không xác nhận quyền, giá, độ trễ, chất lượng hoặc hóa đơn tài khoản thật. Xem OPENROUTER_SETUP.md, API_KEY_MANAGEMENT.md, COST_MANAGEMENT.md và LIVE_AI_TESTING.md. Không dùng biến môi trường chứa khóa. KH_TEXT_LIVE=0 dành cho harness cũ để chặn connect. Bật Live luôn cần người dùng xác nhận trong từng phiên.

## Phase 04

Hoàn thiện hệ thống trước khi chọn model thật. Từ Phase 04 đến hết Phase 12 không yêu cầu hoặc tìm API key, không kết nối AI thật, không bật Live, không nạp tiền, không tải model. Xử lý cục bộ những gì có thể. Mỗi tính năng AI mới phải có Mock Provider ghi nhãn rõ và interface trung lập cho cloud và local. Hoãn lựa chọn, benchmark và xác minh nhà cung cấp thật đến Phase 13. Kết nối văn bản bị tắt mặc định. Bộ thử 03.1 chỉ có đường truyền loopback. Xem [provider hình ảnh](IMAGE_PROVIDERS.md).

## Phase 04.1 • Áp dụng hiện tại

Đọc [AI Access Control](../architecture/AI_ACCESS_CONTROL.md). Bảy nhóm sử dụng guard chung. Cloud chưa cấu hình theo mặc định. KH_TEXT_LIVE tắt ở máy chủ chính. Hai adapter văn bản chỉ kiểm tra với HTTP giả, chưa đánh giá model thật. Không chuyển sang mô phỏng nếu lỗi. Chế độ MOCK cần lựa chọn kiểm thử. Local có thể đọc danh mục dịch vụ theo cấu hình máy chủ. Chưa có adapter tạo nội dung Local. Các nhóm chưa có kết nối trả trạng thái rõ ràng.
