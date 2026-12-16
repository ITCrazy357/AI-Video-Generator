# Kiểm soát ngân sách

Người dùng đặt giới hạn USD ở dự án, production run, công đoạn của run, shot và provider. Còn có ngưỡng cảnh báo, số tác vụ đồng thời và giới hạn retry/regeneration. Lưu dùng revision để tránh ghi đè. Phase này không tự tạo chính sách hay tăng mức trần.

Gateway chỉ giữ ngân sách nếu đủ quyền, capability, model, giá đầy đủ và có ngân sách cấp dự án. Kiểm tra các phạm vi liên quan trong cùng transaction với bản ghi giữ tiền. SQLite tuần tự hóa writer. PostgreSQL dùng advisory transaction lock có phạm vi cùng database. Hai worker cùng tranh ngân sách hoặc quyền submit chỉ một bên nhận được phần hợp lệ. Tiền đang giữ gồm `RESERVED`, `SUBMITTING`, `PENDING` và `UNKNOWN`. Số đã chi tính phần thực tế trừ hoàn tiền có xác nhận. Mức trần tránh chấp nhận báo giá vượt dự trù. Hóa đơn thực tế của provider vẫn cần đối soát.

Portfolio chỉ xem mô phỏng và kho phiên. Các tuyến nhật ký, ngân sách và cấu hình khóa được giữ cho Local. [Pricing](PRICING_ENGINE.md) · [Đối soát](BILLING_RECONCILIATION.md)
