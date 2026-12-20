# AI Provider Gateway

`backend/ai/gateway.mjs` cung cấp `authorizeAI`, `executeText` và hợp đồng nội bộ `executeMetered`. Frontend dùng route của Khung Hình. Adapter OpenRouter và OpenAI hiện hành giữ giao thức văn bản, kiểm tra quyền/model và nhật ký Phase 03.1. `KH_TEXT_LIVE=0` giữ Live tắt. Chưa có route HTTP đưa tác vụ Cloud vào hợp đồng metered.

Adapter truyền vào hợp đồng metered nhận model đã ghim, token idempotency và `AbortSignal` do caller kiểm soát. Trình tự là kiểm quyền và điều kiện đầu vào, giữ ngân sách bằng transaction, claim đúng một lần, gửi, xác thực đầu ra, rồi ghi kết quả hoặc đối soát. Caller chuyển deadline và quản lý poll theo hợp đồng của từng provider. Một request có thể nhận kết quả đồng bộ hoặc mã job chờ. Từ chối trước khi provider tiếp nhận cần bằng chứng rõ ràng mới được giải phóng phần giữ. [Đối soát](../architecture/BILLING_RECONCILIATION.md)

| Mã | Ý nghĩa |
| --- | --- |
| `NOT_CONFIGURED`, `PROVIDER_UNAVAILABLE` | Thiếu lựa chọn hoặc model khác chế độ, đã ngừng, hay kết nối không khả dụng. |
| `NOT_IMPLEMENTED`, `UNSUPPORTED_CAPABILITY` | Adapter chưa triển khai hoặc thuộc tính cần thiết chưa được model hỗ trợ. |
| `PRICE_UNKNOWN`, `BUDGET_EXCEEDED` | Giá thiếu hoặc phạm vi ngân sách không cho phép giữ thêm. |
| `REQUEST_REJECTED`, `UNKNOWN_EXECUTION` | Provider đã từ chối rõ ràng hoặc cần kiểm tra lại trạng thái nhận và tính phí. |
