# Sử dụng Xưởng biên kịch

Chọn dự án đang làm trên trang chính, nhấn Xưởng biên kịch. Xưởng dùng cùng project ID và revision với trình dựng. Chờ Đã lưu trước khi rời trang. Không sửa cùng một dự án ở nhiều tab. Nếu xung đột, lưu tệp nháp rồi tải lại, đối chiếu và nhập lại phần cần giữ.

1. Ở Yêu cầu, nhập đề tài, ý tưởng hoặc dán kịch bản. Mock dùng mỗi dòng văn bản nguồn làm một cảnh. Ô loại và thể loại có danh sách gợi ý, cho phép tự gõ. Để trống trường chữ tùy chọn để tự chọn.
2. Ở Ý tưởng, tạo 3, 5 hoặc 10 lựa chọn. Có thể đánh dấu yêu thích, sửa chi tiết, chọn một để tạo biến thể hoặc chọn nhiều để kết hợp. Bộ lọc loại trùng ID, tiêu đề và logline chuẩn hóa, chưa phát hiện trùng nghĩa.
3. Chọn chế độ và Tiếp tục viết. Nhanh gọi biên kịch một lần. Tiêu chuẩn gồm định hướng, dàn ý, kịch bản và đánh giá. Chuyên nghiệp thêm trau chuốt lời khi phù hợp và kiểm tra liên tục. Biên tập chỉ theo yêu cầu. Mỗi bước lưu kết quả riêng. Nút tiếp tục bỏ qua bước hoàn thành hoặc đã bỏ qua, nút từng bước cho phép chạy riêng.
4. Chỉnh kịch bản, mở Tổng quan để khai báo vai, rồi khai báo vai trong từng cảnh. Mỗi dòng thoại theo mẫu Tên | Lời nói. Có thể thêm, xóa, nhân bản, dịch chuyển, chia đôi hoặc gộp với cảnh sau. Các mốc được tính lại. Khi sửa trước cảnh khóa làm thay đổi mốc của cảnh khóa, máy chủ từ chối lưu. Điều chỉnh lại hoặc mở khóa trước.
5. Bôi đen đoạn trong ô Hành động rồi chọn Sửa đoạn chọn. Có thể viết lại riêng cảnh hoặc cả bài. Mock chèn chỉ dẫn làm văn bản mẫu. Trong Đánh giá, xem nhận xét, chấp nhận hoặc từ chối từng đề xuất. Yêu cầu sửa tạo bản xem trước. Chỉ Áp dụng mới thay nội dung chính.
6. Duyệt kịch bản để giữ bản APPROVED. Sửa tiếp tạo DRAFT. Phiên bản cho so sánh JSON song song và phục hồi bản B vào nháp mới. Lưu trữ kịch bản đánh dấu ARCHIVED độc lập với thùng rác dự án. Có thể mở lại phiên bản cũ. GENERATING là trạng thái đang có bản ghi sử dụng chưa xong. IN_REVIEW là đã nhận đánh giá. REVISION_REQUESTED là đang chờ quyết định bản sửa.
7. Xuất kịch bản JSON trong xưởng để lấy nội dung hiện tại. Nút JSON ở trang dựng vẫn dùng định dạng cũ. Để di chuyển đầy đủ lịch sử dùng sao lưu dự án.

Điểm do AI đánh giá có tính chủ quan. Mock trả điểm cố định 80 để kiểm tra giao diện. Mẫu Tiếng rao cuối phố do người viết chuẩn bị và biên tập trên dữ liệu mock, không phải đầu ra từ dịch vụ AI thật.

## Thao tác văn bản thật

Xem OPENROUTER_SETUP.md. Dùng Cấu hình → Thử riêng từng bước để chạy từng thao tác. Viết lại riêng cảnh chỉ xuất hiện khi có cảnh chưa khóa. Khi Live, nút tiếp tục của cả ba quy trình dừng sau một bước, cần xác nhận lại cho bước kế tiếp. Kết nối không kích hoạt quy trình. Nội dung trước đây có thể là mock, xem nguồn từng bước và nhật ký. Xem LIVE_AI_TESTING.md để thực hiện lần đầu.

## Phase 03.1 • AI văn bản

Trong Cấu hình → Thử riêng từng bước, chọn một thao tác rồi kiểm tra kết quả trước khi tiếp tục. Viết lại riêng cảnh cần có kịch bản và cảnh chưa khóa. Quick, Standard và Professional vẫn có sẵn. Khi Live mỗi lần xác nhận chỉ chạy một bước. Kết nối không tự khởi chạy quy trình. Kiểm tra nguồn từng kết quả vì nội dung cũ có thể được tạo ở Mock.

## Phase 04

Trên bản đã duyệt chọn Tài sản cảnh để mở đúng bản và cảnh. Xem [quy trình](ASSET_MANAGEMENT.md). Chế độ mặc định ngoại tuyến, kết nối thật hoãn đến Phase 13.
