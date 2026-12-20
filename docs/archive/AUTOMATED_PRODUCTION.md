# Xưởng sản xuất tự động

1. Mở **Xưởng tự động** từ trang Local hoặc bản Demo đầy đủ.
2. Chọn dự án trống hoặc tạo dự án mới. Điền tên, chủ đề hoặc ý tưởng, thời lượng, tỷ lệ và FPS. Có thể điền từ văn bản bằng nút **Phân tích theo quy tắc**.
3. Chọn **Mock** để thử quy trình ngoại tuyến. Chọn **Local** để dùng kịch bản, ảnh đã gắn, clip đã nhập hoặc Timeline có sẵn.
4. Chọn chế độ. Tự động chạy qua các điểm duyệt không bắt buộc. Bán tự động chờ xác nhận tại các điểm đã chọn. Thủ công chạy từng công đoạn sau khi có đủ đầu vào.
5. Xem ước tính, lưu, rồi bắt đầu. Khi đang chờ duyệt, có thể mở module tương ứng và chỉnh bản hiện tại trước khi xác nhận.
6. Theo dõi take, cảnh báo QC và bản dựng. Nếu cho phép xuất bản nháp, dữ liệu duyệt QC vẫn giữ nguyên. Tải MP4 và ZIP sau khi bản xuất qua kiểm tra.

Trong **Dữ liệu đã có**, chọn dự án rồi gắn hồ sơ nhân vật, bối cảnh, ảnh, rough cut, Timeline, clip và phụ đề. Khi cần nhập chi tiết, trường JSON nhận danh sách `shots` theo thứ tự với `scene`, `frames`, `title` và `action`. `prompts` nhận `shot` cùng `text`. `videoMap` nhận `shot` cùng ID clip đã nhập. `audio` nhận ID nguồn, vai trò, giây bắt đầu, gain dB và chế độ lặp.

Chọn **Kiểm tra đầu vào** để xem mục sẵn có, các bước bỏ qua và điểm cần xác nhận. Chọn công đoạn muốn bắt đầu. Nếu dữ liệu trước đó chưa đủ, pipeline chạy các phụ thuộc cần thiết hoặc báo lỗi cụ thể. Rough cut và Timeline được mở thành bản dựng mới trước khi phối audio, thêm phụ đề hoặc xuất MP4.

[Kiến trúc](../architecture/PIPELINE_ARCHITECTURE.md) · [Giao diện](../user-guide/PRODUCTION_WORKSPACE.md) · [Kết quả kiểm thử](PHASE11_TESTING.md)
