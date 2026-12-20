> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](../user-guide/AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Kling AI](MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# Sổ chi phí và đối soát

| Trạng thái | Cách xử lý |
| --- | --- |
| `RESERVED` | Giữ dự toán cùng token, dấu vân tay và bảng giá. |
| `SUBMITTING` | Một worker đã claim quyền gửi bằng cập nhật có điều kiện. |
| `PENDING` | Đã có mã Kling và chờ người dùng tra cứu. Với Veo cũ, nhập kết quả thủ công và đối soát đúng mã trên chứng từ. |
| `UNKNOWN` | Có thể đã nhận hoặc đã tính phí. Giữ tiền và chặn gửi tác vụ tương đương. |
| `SETTLED` | Ghi chi phí thực tế. Hoàn tiền chỉ khi có xác nhận. |
| `RELEASED` | Giải phóng sau khi có bằng chứng provider từ chối hoặc giao dịch không bị tính. |

Token dùng lại cùng yêu cầu trả bản ghi đã có. Đổi nội dung dưới cùng token bị từ chối. Khi worker ngắt sau claim, service nội bộ có thể chuyển lần gửi quá hạn sang `UNKNOWN`. Đối soát dùng mã lý do đã chuẩn hóa. Không lưu key, payload provider hoặc nội dung prompt thô trong sổ. Màn hình usage và lỗi dùng bản ghi đã lọc.

## Phục hồi và đối soát văn bản từ Phase 13.2.1

Gateway giữ ngân sách và nhận quyền gửi trong một transaction. Chỉ gọi adapter sau khi commit thành công. Gửi lại cùng token trả về bản ghi đã có, kể cả khi lần trước dừng ở `RESERVED`. Không tiếp tục giao dịch đó bằng cách gọi lại provider.

Local kiểm tra khi khởi động. Khi Live được cho phép, kiểm tra lại mỗi phút. Khi chạy worker ngoại tuyến, kiểm tra thêm một lần sau 331 giây để bao phủ lần khởi động lại quá sớm. Mốc hết hạn là 330 giây.

- Khoản giữ Cloud cũ chỉ được giải phóng nếu vẫn ở `RESERVED`, thời điểm cập nhật trùng lúc tạo, còn thông tin giá và model, chưa có mã provider, biên nhận, chi phí hoặc thông tin sử dụng mâu thuẫn. Cập nhật có điều kiện cạnh tranh với quyền gửi. Sổ lưu `NEVER_CLAIMED` và `INTERRUPTED_BEFORE_SUBMIT`.
- `SUBMITTING` quá hạn chuyển sang `UNKNOWN`. Không giải phóng theo tuổi của yêu cầu đã nhận quyền gửi, kể cả khi thiếu phản hồi. `PENDING` và `UNKNOWN` tiếp tục giữ ngân sách.

Trong **Cài đặt**, chọn đúng dự án và mở **Lịch sử phí và đối soát**. Kiểm tra nhà cung cấp, tác vụ, thời điểm và dự toán. Chọn **Đối soát bằng chứng từ** cho giao dịch chưa xác định. Nếu đã có mã yêu cầu, nhập đúng mã trên chứng từ để đối chiếu.

Nếu mất mã phản hồi, liên hệ nhà cung cấp hoặc kiểm tra hóa đơn trước khi xác nhận. Khi chưa thể xác định đúng lượt, giữ nguyên `UNKNOWN`. Khi đã xác định đúng lượt, nhập mã dòng hóa đơn và phí thực tế hoặc mã phiếu hỗ trợ xác nhận không tính phí. Mã phải riêng cho giao dịch. Phiên Local có thể ghi nhận chứng từ ngoại tuyến. Ứng dụng không xác thực nội dung chứng từ với nhà cung cấp. Lưu chứng từ gốc riêng để có thể đối chiếu về sau.

Ledger lưu kết luận, thời điểm, mã lỗi gốc và SHA-256 của cặp nhà cung cấp cùng mã chứng từ chuẩn hóa. Không lưu mã chứng từ thô. Cùng một chứng từ của một provider chỉ được dùng một lần. Không thay đổi kịch bản, quyền duyệt hoặc gửi lại tác vụ khi đối soát. [Gateway](../archive/AI_PROVIDER_GATEWAY.md) · [Ngân sách](BUDGET_CONTROL.md)
