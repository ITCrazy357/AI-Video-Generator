# Dự toán chi phí

Trong Quản lý AI → Dự toán, nhập thời lượng Timeline, số scene/shot, số clip AI, số shot dùng lại, độ dài mỗi clip được provider tính phí và số lượt làm lại. Có thể thêm token văn bản và phân tích, số ảnh, ảnh tham chiếu cần tạo, ký tự hoặc giây lời đọc, nhạc, hiệu ứng, QC và lip-sync. Phần trăm dự phòng cộng riêng. Tỷ giá VND do người dùng nhập, với nhãn thủ công. Dự toán xem trước không ghi sổ chi phí và không gọi provider.

Số giây provider tính phí dựa vào từng clip tạo mới cộng các lần tạo lại. Số giây Timeline chỉ mô tả bản dựng. Khi một dòng giá chưa đủ, màn hình hiển thị phần đã biết. So sánh hai kịch bản bằng cách giữ nguyên cấu hình đầu vào và thay số clip tạo AI, mức tái sử dụng hoặc model.

Ví dụ công khai cho video 5 phút, chọn 10 shot chuyển động, mỗi shot 6 giây. Giá output Standard 720p Gemini Omni 1.2 Flash tương đương $0.069504/giây. Phần 60 giây tạo mới là $4.17024. Thêm hai lần tạo lại 6 giây thành $5.004288. Tạo đủ 300 giây tương ứng $20.8512 phần output. Input video, phí khác và quyền tài khoản chưa tính trong các con số này. Với GPT‑4.1 mini qua OpenRouter Standard, ví dụ 12.000 token vào và 4.000 token ra tương đương $0.0112 theo giá công khai của đường đã đối chiếu. [Google](https://aistudio.google.com/docs/pricing#gemini-omni-1.2-flash) · [OpenRouter](https://openrouter.ai/openai/gpt-4.1-mini)

Cách tiết kiệm cho khâu dựng là giữ các cảnh chuyển động AI cho những cú máy chính, còn lại dùng clip đã duyệt, ảnh có quyền sử dụng và chuyển động FFmpeg. Có thể thu giọng, viết phụ đề và ghép cục bộ. Test 12, 30, 60, 180, 300, 600 và 1800 giây dùng giá fixture, tách riêng khỏi ví dụ công khai.
