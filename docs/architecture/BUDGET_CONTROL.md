# Kiểm soát ngân sách

Trong [hộp xác nhận](../user-guide/AI_CONNECTION_MANAGEMENT.md), phần còn dùng được là mức nhỏ nhất của các phạm vi áp dụng. Khoản UNKNOWN đã nằm trong tổng giữ. Số dư provider chỉ là thông tin riêng. Tỷ giá tham khảo ở mục Dự toán có nguồn là người nhập và thời điểm tính, không đổi sổ USD.

Người dùng đặt giới hạn USD ở dự án, production run, công đoạn của run, shot và provider. Còn có ngưỡng cảnh báo, số tác vụ đồng thời và giới hạn retry/regeneration. Lưu dùng revision để tránh ghi đè. Phase này không tự tạo chính sách hay tăng mức trần.

Gateway chỉ giữ ngân sách nếu đủ quyền, capability, model, giá đầy đủ và có ngân sách cấp dự án. Kiểm tra các phạm vi liên quan trong cùng transaction với bản ghi giữ tiền. SQLite tuần tự hóa writer. PostgreSQL dùng advisory transaction lock có phạm vi cùng database. Hai worker cùng tranh ngân sách hoặc quyền submit chỉ một bên nhận được phần hợp lệ. Tiền đang giữ gồm `RESERVED`, `SUBMITTING`, `PENDING` và `UNKNOWN`. Số đã chi tính phần thực tế trừ hoàn tiền có xác nhận. Mức trần tránh chấp nhận báo giá vượt dự trù. Hóa đơn thực tế của provider vẫn cần đối soát.

## Portfolio trên nhánh Phase 14

Chỉ mở hai tác vụ OpenAI trong xưởng chính khi cấu hình máy chủ hợp lệ. Dùng chung cơ chế và sổ dự toán từ 13.4.4. Một kịch bản và hai ảnh không kèm ảnh tham chiếu giữ tổng cộng 0,50 USD. Cùng một phiên có thể tiếp tục đến khi phần còn lại không đủ cho yêu cầu kế tiếp.

Khách không sửa ngân sách hoặc khóa. Mọi phiên và dự án dùng chung 2 USD cho toàn đợt, không đặt lại theo ngày hay khi triển khai. Từ 14.1.2, mã phiên chỉ dùng để ghi nhận nguồn của khoản giữ trong sổ. Các khoản đã giữ trước đây vẫn được tính. Demo chỉ mô phỏng. Máy chủ cấp ngân sách dự án khi lập dự toán đầu tiên. Sau khi xác nhận, SQLite giữ yêu cầu theo dự án. Tiến trình cha khóa giao dịch PostgreSQL, tính lại số dư chung và ghi khoản giữ duy nhất trước khi cho phép gửi. Thiếu cấu hình, lỗi sổ, phản hồi trễ, trùng token hay thiếu hạn mức đều chặn gửi. Không tự hoàn khoản PostgreSQL kể cả khi mất phản hồi hoặc nhà cung cấp từ chối.

Một kịch bản giữ 0,10 USD, dự phòng 32.000 token đầu vào và giới hạn 12.000 token đầu ra. Một ảnh 720p chất lượng medium giữ 0,20 USD, dự phòng 10.000 token văn bản và 5.000 token ảnh đầu ra. Mỗi tham chiếu cộng 0,05 USD cho 6.250 token, tối đa bốn ảnh. Dự toán dùng [giá văn bản](https://developers.openai.com/api/docs/models/gpt-6.1-terra) và [giá ảnh](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare) trong catalog. Thay đổi giá khiến dự toán khác mức cố định sẽ chặn gửi. Đây là giới hạn dự toán của ứng dụng. Phí thực tế phụ thuộc cách OpenAI tính token và đơn giá tại thời điểm gửi. Đối chiếu với tài khoản riêng của chủ ứng dụng.

[Pricing](PRICING_ENGINE.md) · [Đối soát](BILLING_RECONCILIATION.md)
