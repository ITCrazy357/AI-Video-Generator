# Nhà cung cấp văn bản

backend/providers.mjs đăng ký textProviders tách khỏi invoke của video cũ. backend/text/adapters.mjs triển khai hai client Chat Completions với JSON Schema, không dùng SDK. OpenRouter tái sử dụng địa chỉ gốc trong backend/openrouter.mjs. Chưa có provider ảnh. Xưởng biên kịch không gọi luồng video.

| Nhà cung cấp | Model mặc định | Endpoint |
| --- | --- | --- |
| MockTextProvider | fixture-v1 | Chạy trong tiến trình, không mạng |
| OpenAITextProvider | gpt-4.1-mini | POST https://api.openai.com/v1/chat/completions |
| OpenRouterTextProvider | openai/gpt-4.1-mini | POST https://openrouter.ai/api/v1/chat/completions |

Đã đối chiếu tài liệu [model OpenAI](https://developers.openai.com/api/docs/models/gpt-4.1-mini), [Chat Completions](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create), [model OpenRouter](https://openrouter.ai/openai/gpt-4.1-mini) và [Structured Outputs](https://openrouter.ai/docs/guides/features/structured-outputs). Chưa xác minh quyền truy cập, giá hoặc phản hồi thật.

## Cấu hình

Trong Xưởng chọn Cấu hình. Model, temperature, timeout, chính sách retry và ngân sách thuộc từng dự án. Ngôn ngữ nằm ở Yêu cầu. Model tùy chỉnh cần hỗ trợ json_schema strict. OpenAI dùng max_completion_tokens, OpenRouter dùng max_tokens và require_parameters. Nhiệt độ −1 bỏ tham số. Với model tùy chỉnh chưa xác minh, adapter bỏ temperature.

Mặc định mock. Chọn nhà cung cấp thật trên giao diện không tự bật kết nối. Máy chủ phải được khởi động riêng với KH_TEXT_LIVE=1 và có OPENAI_API_KEY hoặc OPENROUTER_API_KEY trong môi trường tiến trình. Mỗi lần gọi thật cần xác nhận trên UI. Không dán khóa vào biểu mẫu, mã, log, tệp cấu hình hoặc tài liệu. KH_PROVIDER của luồng video cũ độc lập với KH_TEXT_LIVE.

## Mức kiểm chứng

Đã thử tạo payload ngoại tuyến và chặn đường gọi thật trong tests/phase03.mjs. Không gửi request thật. Chỉ sau khi có phê duyệt riêng mới thử một lượt tạo 3 ý tưởng bằng brief giả, đặt requests=1, retries=0, trần token thấp và hạn mức ở nhà cung cấp. Kiểm tra phản hồi, usage, trường cost, lỗi cắt ngắn và lịch sử trước khi thử viết kịch bản.

Mock tạo văn bản mẫu tiếng Việt theo dữ liệu đầu vào, không mô phỏng chất lượng sáng tác hoặc dịch thuật. fault của /studio chỉ có hiệu lực với mock. Các giá trị gồm invalid, missing, duration, timeout, rate, auth, credits, unavailable, partial, duplicate và unknownCost.
