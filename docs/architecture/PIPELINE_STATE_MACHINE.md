# Trạng thái công đoạn

```mermaid
stateDiagram-v2
 CREATED --> PENDING
 PENDING --> READY: đủ dependency
 READY --> RUNNING: worker giữ lease
 RUNNING --> READY: lưu checkpoint hàng đợi con
 RUNNING --> COMPLETED
 RUNNING --> SKIPPED
 RUNNING --> WAITING_APPROVAL
 WAITING_APPROVAL --> READY: duyệt
 WAITING_APPROVAL --> FAILED: từ chối
 RUNNING --> RETRYING
 RETRYING --> READY
 RUNNING --> PAUSED
 RUNNING --> BLOCKED
 RUNNING --> FAILED
 RUNNING --> UNKNOWN
 RUNNING --> CANCELLED
 PAUSED --> READY
 BLOCKED --> READY
 FAILED --> READY
 CANCELLED --> READY
 UNKNOWN --> READY: xác nhận đã đối soát
 COMPLETED --> OUTDATED
 SKIPPED --> OUTDATED
 OUTDATED --> PENDING
```

Mỗi lần chuyển trạng thái kiểm tra lease hiện tại. Lệnh đồng thời từ hai tab dùng revision của lần chạy. Worker đặt checkpoint của job con cùng giao dịch cập nhật công đoạn. Công đoạn ngoài giao dịch chỉ ghi nhận kết quả khi lease còn hiệu lực.
