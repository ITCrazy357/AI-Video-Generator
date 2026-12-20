# Đơn vị và nguồn giá

Kling 3.0 dùng đơn giá USD/giây do chủ tài khoản xác nhận khi bật Live. Máy chủ ghim nguồn `OPERATOR_CONFIRMED`, phiên bản giá và cấu hình 720p không tiếng. Mỗi giây ứng với 1.000 videoMs. Khi chưa có giá, dự toán để trống và chặn gửi. Giá thay đổi không cho phép gửi trùng một tác vụ chưa rõ kết quả. [Cách xác nhận đơn giá](../user-guide/AI_CONNECTION_MANAGEMENT.md).

Tính bằng số nguyên phần tỷ USD với phép nhân `BigInt`. Làm tròn lên theo từng đơn vị thành tiền rồi cộng. Đơn vị hỗ trợ gồm token đầu vào, đầu ra, cached token, ảnh, mili giây hoặc số clip video tạo, mili giây âm thanh, ký tự, request và credit. Mức giá có thể mang điều kiện như độ phân giải. Quy tắc báo lỗi nếu hai mức có cùng độ ưu tiên và cùng áp dụng.

Mỗi giá công khai có nguồn, version và đơn vị. Các mức trong fixture dùng để chạy dự toán giả lập. Thiếu giá hiển thị **Chưa có dữ liệu giá**. Giá chỉ bao gồm output trả `PARTIAL`. Tổng và tình trạng vượt ngân sách để trống khi một dòng đang thiếu giá hoặc mới tính một phần. Tác vụ Local hoặc Mock ghi chi phí API thực tế 0. [Nguồn và ứng viên](../archive/AI_PROVIDER_RESEARCH.md) · [Dự toán](../archive/COST_ESTIMATOR.md)
