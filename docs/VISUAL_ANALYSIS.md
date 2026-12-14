# Phân tích hình ảnh cục bộ

FFmpeg giải mã xuống RGB 96 × 54. Quick lấy khoảng 2 mẫu mỗi giây, Standard mặc định 6, Deep xét tất cả. Luồng phân tích giữ bộ đệm khung, thống kê và một nhóm mẫu thay vì lưu một ảnh cho mỗi frame. Các mẫu có timestamp FFmpeg và frame index nguồn. Frame đầu, giữa, cuối hoặc index tùy ý có thể xuất JPEG bằng giải mã theo index. Với VFR, đổi từ timestamp nhập sang index chỉ là ước lượng nếu thời điểm không trùng mẫu. Bằng chứng có hash và nguồn.

Trắng/đen dùng tỷ lệ pixel Y trên 235/dưới 20. Preset mặc định cần ít nhất 94% khung và khoảng 0,3 s. Báo thiếu sáng/quá sáng theo trung bình Y. Freeze dùng sai biệt Y, mặc định dưới 1 trong tối thiểu 1,4 s. Độ nét dùng trung bình bình phương Laplacian ở kích thước mẫu, kèm histogram RGB/Y, độ tương phản, độ bão hòa và màu phổ biến theo ô lượng tử hóa. Mẫu liền kề dùng độ khác biệt Y cho cut, nhảy chuyển động và thay đổi độ sáng. Flicker theo đợt tăng giảm liên tiếp. Không có phân đoạn chủ thể, optical flow hoặc phân loại rung máy.

So trùng chính xác bằng SHA-256. So gần trùng theo mẫu luma nhiều thời điểm với ít nhất ba mẫu và thời lượng gần nhau, phạm vi 50 báo cáo hoàn thành gần nhất cùng dự án. Điểm khác biệt luôn là gợi ý. Ngưỡng điều chỉnh ở preset. Màu và brightness không quyết định chất lượng nghệ thuật, tính chủ đích, khuôn mặt hay hành động. Không tuyên bố confidence khi chưa hiệu chỉnh.
