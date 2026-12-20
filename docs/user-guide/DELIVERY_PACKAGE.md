# Gói bàn giao

Tải MP4 ở phần tiến độ sau công đoạn kiểm chứng. Gói ZIP bổ sung kịch bản TXT và JSON, storyboard, danh sách shot CSV, prompt, SRT và VTT, WAV master và stem nếu đã mix, báo cáo QC và báo cáo chi phí Mock khi có dữ liệu tương ứng. Gói cũng có ảnh đại diện khi take đã tạo thumbnail.

- manifest.json ghi SHA-256 từng tệp trong gói và định danh bản xuất.
- export.json ghi FPS, kích thước, thời lượng, codec, số frame và SHA-256 của MP4 đã giải mã.
- Dùng **Chọn nội dung ZIP** ở Local để chọn nhóm tệp. File lớn hơn giới hạn dung lượng cần chọn bớt mục.
- ZIP là bản bàn giao kết quả. Để lưu hoặc khôi phục trạng thái điều phối, dùng [sao lưu kho sản xuất](../architecture/PIPELINE_RECOVERY.md).
