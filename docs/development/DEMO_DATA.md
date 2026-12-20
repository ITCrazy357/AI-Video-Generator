# Dữ liệu mẫu Demo

`frontend/demo/media/samples.r1.json` chứa ba mẫu do dự án biên soạn. Mỗi mẫu có ý tưởng, tên cảnh, bối cảnh, hành động, thoại hoặc lời dẫn. Browser dựng bản sao storyboard và Timeline từ các module hiện có. Đường dẫn HTTP của bộ mẫu vẫn bắt đầu bằng `/portfolio-media/`.

- **Chuyến tàu cuối** có Lam và Minh, sân ga, tấm vé và lời thoại.
- **Bình giữ nhiệt** minh họa góc cận, mở nắp và bố cục sản phẩm. Clip có fade chuyển cảnh và nội dung giới thiệu.
- **Vòng nước** minh họa bay hơi, ngưng tụ, mưa và lời dẫn dưới dạng phụ đề.

Ba MP4 640×360, 24 FPS, 12 giây dùng đồ họa hình học tạo cục bộ bằng FFmpeg, font hệ thống để vẽ chữ, âm nền là tín hiệu tổng hợp. Không chứa giọng người, hình cá nhân, mẫu do cloud sinh hay tệp lấy từ project cá nhân. Tệp M4A riêng tái dùng âm nền để thử chức năng nghe và track audio.

Ảnh bìa được lấy từ giây thứ nhất của video Chuyến tàu cuối. Dữ liệu mẫu độc lập với SQLite và B2, được phục vụ qua allowlist và cache theo tên revision. Khi thay tài nguyên, dùng tên revision mới và cập nhật allowlist cùng Dockerfile.
