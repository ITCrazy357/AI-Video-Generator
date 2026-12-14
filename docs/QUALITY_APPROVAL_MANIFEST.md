# Quality Approval Manifest 1.0

Manifest bàn giao cặp storyboard và version với Video Assembly Manifest 1.0. Mỗi shot mang take đã chọn, SHA-256, đường dẫn tương đối, số frame, trạng thái QC, duyệt, lượt phân tích, vấn đề mở, ngoại lệ và bao phủ. READY_FOR_TIMELINE cần take đã duyệt kỹ thuật và duyệt QC, hoặc duyệt có ngoại lệ đã ghi. NEEDS_REVIEW khi mới có take hoặc chưa duyệt, NEEDS_REPAIR khi lỗi kỹ thuật còn mở, MISSING_VIDEO khi không có media, OUTDATED nếu nguồn/phụ thuộc đổi.

Truy xuất mã hash hiện tại khi xuất để tránh duyệt dựa trên tệp cũ. Dữ liệu giúp tạo Timeline Editor ở Phase 08. Ý nghĩa của đường dẫn phụ thuộc vào kho dự án. Không chứa cấu hình khóa. Scope Rough Cut có report riêng cho chính file; trạng thái của từng shot dựa trên take tương ứng.

## Sử dụng trong Timeline

Timeline hiển thị trạng thái take đã chọn và đối chiếu trước render. Khi xác nhận xuất một bản dựng nháp, các quyết định duyệt chất lượng giữ nguyên. [Bàn giao Timeline](TIMELINE_HANDOFF.md).
