# Tích hợp kịch bản OpenAI

Chỉ hỗ trợ OpenAI trực tiếp. GET /v1/models/{model} kiểm tra truy cập model. POST /v1/chat/completions sử dụng JSON Schema chặt, store=false, giới hạn đầu ra và không tự retry. Xem [giá và hợp đồng](../architecture/MEDIA_AI_INTEGRATION_PLAN.md) và [quyền từng tác vụ](../user-guide/AI_CONNECTION_MANAGEMENT.md).

Token nội bộ dùng để chặn gửi trùng. Khả năng chống trùng ở API provider cần hợp đồng riêng. Giới hạn tần suất có thể thay đổi theo tài khoản. Lỗi 429 do rate limit phân biệt với quota hoặc hết số dư. Timeout và mất kết nối giữ trạng thái chưa đối soát, với 0 lượt tự gửi lại.
