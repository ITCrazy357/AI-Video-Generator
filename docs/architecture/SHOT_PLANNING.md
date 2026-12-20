# Lập kế hoạch shot

planning.mjs nhận phiên bản kịch bản đã duyệt, dữ liệu Thư viện và cấu hình thời lượng.

- Thủ công tạo bảng trống. Thêm theo cảnh, chèn trước hoặc sau. Khi đổi cảnh, hệ thống lấy lại tài sản của cảnh đích.
- Tự động cục bộ chia từng cảnh theo [frame](SHOT_DURATION_ENGINE.md), phân phối nguyên dòng thoại và nhóm câu theo thứ tự. Khi thiếu hành động riêng có thể lặp hành động cuối. Cần biên tập nhịp thoại và điểm cắt.
- AI Director chỉ gợi ý nhịp Dynamic qua MockTextProvider khi chọn Mock. Không có phân tích đạo diễn bằng mô hình thật.

## Tài sản và chỉnh sửa

Chọn tài sản chính và liên kết của cặp phiên bản kịch bản với ID cảnh, sau đó lấy cả hồ sơ liên quan như trang phục. Giá trị theo cảnh áp lên bản ghim. Thuộc tính bị khóa lấy theo Thư viện. Ghi đè theo shot nằm trong over. Cần kiểm tra lại sau khi đổi phiên bản hay di chuyển shot.

Tách chia đôi frame, giữ lời tại phần đầu và khung cuối tại phần sau. Gộp hai shot kề cùng cảnh cộng thời lượng, ghép hành động, lời, âm thanh và liên kết. Xem lại camera và bố cục của shot đầu. Shot bị lấy ra được lưu trong trash. Nhân bản tạo ID khác. Sau thay đổi, kiểm tra tổng frame cảnh và khung nối.

production.mjs so sánh metadata nhân vật, trang phục, bối cảnh, thời điểm, ánh sáng, trạng thái đạo cụ, hướng và tham chiếu. Mất tệp, thiếu tài sản hoặc sai khóa có thể chặn duyệt. Không đánh giá khuôn mặt hay tính hợp lý của hành động qua pixel.
