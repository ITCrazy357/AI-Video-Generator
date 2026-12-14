# Take và phiên bản video

video_versions giữ shot, bản storyboard, batch, job và fingerprint. JSON giữ prompt, tài sản, phiên bản shot, thiết lập, metadata hai tệp, chi phí, khung đầu/cuối, thumbnail và provenance phụ thuộc. Take đầu tiên được chọn chính nếu shot chưa có take chính. Người dùng chọn lại, duyệt, yêu thích, ghi chú, lưu trữ hoặc phục hồi. Cửa sổ so sánh khởi phát hai video từ cùng một vị trí; trình duyệt có thể trôi nhẹ khi phát.

Bật **Tái sử dụng đầu vào trùng** khi muốn cache. Fingerprint dùng cấu hình, camera, prompt, phiên bản tài sản, hash ảnh, hash video nhập và hash của take cha. Cache chỉ tìm trong cùng dự án, xác minh hash gốc và trim, ghi take mới tham chiếu media hiện có. Duyệt take hoặc đổi take nguồn không tự chạy job. Nếu khác ID nguồn, những take phụ thuộc hiển thị OUTDATED và bản ghép hiện hành sẽ chặn.

Full backup và nhân bản sao chép nguồn, take, tệp khung, xuất bản, snapshot, job và lượt. Khôi phục sang dự án mới với các khóa đã ánh xạ lại. Job gián đoạn trong bản sao được đóng, batch chuyển ARCHIVED.
