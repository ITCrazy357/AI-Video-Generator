# Vision AI

MockVisionProvider trả kịch bản neutral, style hoặc continuity cố định với source MOCK và score null. Giao diện chỉ chạy Mock khi người dùng chọn. Kết quả không nhập kho cảnh báo thật và không tính điểm.

Cloud và Local Vision inference chưa có adapter. Cloud gọi guard nhóm vision với capability inspect và đi theo cơ chế Phase 04.1. Hộp thoại mở tab Vision AI mới, giữ shot và lượt kiểm tra, không gửi lại. Contract có phân tích ảnh và khung, so sánh, tư vấn shot/continuity, khai báo video chưa thực thi, dự toán 0 cho mock. Avatar, danh tính, tính đúng của hành động và prompt cần model phù hợp và dữ liệu kiểm chứng sau này.
