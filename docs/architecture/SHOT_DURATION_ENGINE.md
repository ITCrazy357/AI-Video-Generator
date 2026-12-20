# Thời lượng theo frame

Mốc cảnh bằng round(endTime × FPS) trừ round(startTime × FPS). Timeline liên tiếp theo khoảng [start, end). Thời lượng sử dụng bằng generation trừ trimIn và trimOut, tất cả theo frame nguyên. FPS nguyên 1–120. Không xử lý timecode drop-frame.

splitFrames tính số shot khả thi theo min, max và giới hạn clip lớn nhất. Để trống danh sách clip nếu thời lượng linh hoạt. Slow và Fast nhân thời lượng ưu tiên với 1,5 hoặc 0,6. Dynamic thay đổi theo cảnh. Normal và Custom dùng giá trị nhập. Thuật toán thử số lượng gần mục tiêu và mức tối thiểu, phân bổ phần dư, rồi chấm theo frame dư và độ lệch nhịp. Đây là tìm kiếm giới hạn. Mục tiêu tổng dùng để cảnh báo khi khác kịch bản.

Ví dụ 13 giây ở 24 FPS, clip 4, 6, 8 giây, ưu tiên 6. Hai shot dùng 168 và 144 frame. Cần tạo 192 và 144 frame, cắt 24 frame cuối shot đầu. Tổng dùng 13 giây và tính dự toán 14 giây.

Dự toán dùng một yêu cầu mỗi shot cộng các khung đầu và cuối còn thiếu. Nhập đơn giá ảnh và chọn đơn vị video theo giây tạo, lần tạo, token ước lượng hoặc chi phí local cố định. Thiếu giá hiện Chưa xác định. Có thể lưu nhiều phương án giá trên cùng kế hoạch. Không gửi yêu cầu tính phí.
