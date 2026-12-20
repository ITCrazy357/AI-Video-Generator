# Xuất bản tiền kỳ

Chọn **Xuất** sau khi lưu. Các định dạng đều dùng dữ liệu và công cụ cục bộ.

- Storyboard JSON giữ tài liệu biên tập gồm cả trash. Phục hồi dự án dùng Backup.
- [Production Manifest](../architecture/PRODUCTION_MANIFEST.md) bổ sung mốc thời gian, kiểm tra, cảnh, prompt và thông tin ảnh.
- Shot List CSV dùng cho bảng tính. Giá trị có ký tự mở đầu công thức được thêm dấu nháy.
- PDF A4 ngang và PNG chia 6 shot mỗi trang. PDF nhúng ảnh raster để giữ chữ tiếng Việt và ghép trang bằng Web Worker. PNG nhiều trang có thể cần trình duyệt cho phép tải nhiều tệp.
- [Animatic MP4](ANIMATIC_PREVIEW.md) hiện liên kết tải sau khi xác minh. Bản máy chủ nằm trong thư mục exports của dự án. Lưu riêng thành phẩm khi cần.

Xem [thư mục mẫu](../../examples/phase05). tests/phase05.mjs tạo lại tệp từ dự án tạm. tests/benchmark05.mjs đo xuất manifest, không đo render MP4.
