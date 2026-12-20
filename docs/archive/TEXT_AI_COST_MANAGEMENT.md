> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Veo](../architecture/MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# Chi phí văn bản và đối soát

Trước mỗi lần gửi, màn hình xác nhận hiện model, dữ liệu, ước tính input, giới hạn output, phần dự trù nội bộ và mức còn lại. Gateway xác nhận lại giá và quyền, giữ tiền trên transaction, rồi lấy quyền submit bằng cập nhật có điều kiện. Khóa chống trùng gắn với nhiệm vụ, revision, tham số, model và dữ liệu prompt. Chi phí không được giữ lần thứ hai cho cùng token.

Một phản hồi 4xx xác nhận bị từ chối có thể giải phóng phần giữ. Mất kết nối, timeout hoặc thiếu chứng từ vẫn giữ `UNKNOWN`. Không tự thử lại. OpenRouter có thể đối soát khi có generation ID. Chi phí và mã giao dịch khác nhau giữa nhà cung cấp. Số tiền kế hoạch có thể khác hóa đơn vì tokenization và routing. Khi nhập hóa đơn thủ công, phải đối chiếu mã giao dịch ghi nhận và giữ nguyên bằng chứng nguồn.

Dự án thử có trần 0,10 USD, cảnh báo 80%, một tác vụ có phí đồng thời và 0 lượt retry. Giá từ snapshot và đối chiếu kết nối. Lịch sử Mock và lịch sử hóa đơn giữ nguồn riêng. [Ngân sách](../architecture/BUDGET_CONTROL.md) · [Sổ chi phí](../architecture/BILLING_RECONCILIATION.md)
