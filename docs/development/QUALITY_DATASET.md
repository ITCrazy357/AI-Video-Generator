# Bộ video có nhãn

Chạy node tests/quality-dataset.mjs để tạo 30 video nhỏ bằng FFmpeg. labels.json mô tả công thức, metadata kỳ vọng, chủ đích, issue và khoảng thời gian. tests/phase07.mjs phân tích qua API trên kho tạm, xuất detectors.json.

Đếm TP/FP/TN/FN cho các cặp ca và detector có nhãn. Khoảng nhãn có dung sai 0,85 s. Một ca chỉ tính một kết quả cho mỗi detector. Ca có chủ đích đánh giá báo nhầm theo ý đồ, dù detector có thể đọc đúng tín hiệu đứng hình hoặc cut. Precision, recall và F1 là null nếu mẫu số bằng 0. Các con số dựa trên tập tổng hợp nhỏ; không suy rộng sang phim thật. Ca xuất hiện cùng khung đầu kiểm thử bộ so trùng nhiều mẫu. Header detector không đọc tên hoặc nhãn để chọn kết quả.
