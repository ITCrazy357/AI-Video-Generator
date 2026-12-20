> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Kling AI](MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# Kiến trúc Text AI

Từ 13.3, [quyền kết nối](../user-guide/AI_CONNECTION_MANAGEMENT.md) theo phiên được kiểm lại tại access, Xưởng, Pipeline và khi lập dự toán. Việc bật Live bị từ chối nếu đã thay kết nối trong lúc lưu cấu hình. Chuỗi thực thi dưới đây tiếp tục dùng transaction của 13.2.1.

Trước Phase 13.2, Xưởng ghi dự trù và gọi adapter trực tiếp qua `executeText`. Sổ `ai_ledger` Phase 13.1 tồn tại riêng và Pipeline văn bản dùng Mock trong worker.

Luồng hiện tại đi từ chuẩn bị theo revision, kiểm quyền Phase 04.1, phân giải model, ước tính và xác nhận theo phiên, đến giữ ngân sách và gửi một lần. Gateway tách trạng thái tính phí khỏi trạng thái nội dung. Một ứng viên phải qua schema và kiểm tra nghiệp vụ trước khi lưu revision. Bảng `usage_logs` tiếp tục phục vụ lịch sử; sổ `ai_ledger` kiểm soát tiền Cloud. Chi phí trình bày trong lịch sử Xưởng là bản phản chiếu của sổ, không được cộng thêm vào ngân sách Cloud.

Worker Pipeline không cầm khóa. Người dùng xác nhận yêu cầu tại công đoạn đang chờ. Stage nạp kết quả đã lưu theo run, công đoạn và generation. Công đoạn ảnh/video/audio tiếp tục sử dụng chế độ riêng. Tác vụ Cloud chưa có bản ghi thành công sẽ dừng ở trạng thái cần xác nhận. [Đối soát](../archive/TEXT_AI_COST_MANAGEMENT.md)
