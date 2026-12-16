# Sổ chi phí và đối soát

| Trạng thái | Cách xử lý |
| --- | --- |
| `RESERVED` | Giữ dự toán cùng token, dấu vân tay và bảng giá. |
| `SUBMITTING` | Một worker đã claim quyền gửi bằng cập nhật có điều kiện. |
| `PENDING` | Đã ghi mã job và chờ kết quả ở adapter tương lai. |
| `UNKNOWN` | Có thể đã nhận hoặc đã tính phí. Giữ tiền và chặn gửi tác vụ tương đương. |
| `SETTLED` | Ghi chi phí thực tế. Hoàn tiền chỉ khi có xác nhận. |
| `RELEASED` | Giải phóng sau khi có bằng chứng provider từ chối hoặc giao dịch không bị tính. |

Token dùng lại cùng yêu cầu trả bản ghi đã có. Đổi nội dung dưới cùng token bị từ chối. Khi worker ngắt sau claim, service nội bộ có thể chuyển lần gửi quá hạn sang `UNKNOWN`. Đối soát dùng mã lý do đã chuẩn hóa. Không lưu key, payload provider hoặc nội dung prompt thô trong sổ. Màn hình usage và lỗi dùng bản ghi đã lọc.

Việc truy vấn provider, hủy job và xác nhận hoàn tiền qua tài khoản thật để lại cho adapter ở phase sau. Bài kiểm thử loopback chứng minh luồng nội bộ và giữ tiền khi mất kết nối. [Gateway](AI_PROVIDER_GATEWAY.md) · [Ngân sách](BUDGET_CONTROL.md)
