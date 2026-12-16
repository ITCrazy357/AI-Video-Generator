# Chọn model

Thứ tự áp dụng là tác vụ → shot → dự án → nhóm → ứng dụng. Một lựa chọn cụ thể sai capability hoặc sai chế độ trả lỗi rõ ràng. Các mặc định lưu theo phạm vi chỉ áp dụng trong chế độ đang chạy. Dữ liệu lưu có revision để phát hiện hai tab cùng sửa. Bản cũ của Phase 11 vẫn đọc được.

Pipeline ghim cấu hình khi tạo run, hiển thị model cho công đoạn và dùng lựa chọn trực tiếp khi tạo lại phần được hỗ trợ. Kịch bản đã duyệt chỉ thay khi người dùng chạy lại và đi qua các bước duyệt hiện có. Chọn model video cho một shot giữ các shot còn lại. Nhánh đổi giọng giữ video nguồn. Đổi thiết lập xuất chỉ chạy phần dựng và xuất. Các màn hình tạo riêng ngoài Pipeline giữ cấu hình kết nối đã có ở Phase 04.1.

| Hồ sơ | Ưu tiên |
| --- | --- |
| ECONOMY | Chi phí đã biết và tái sử dụng. Trong dự toán, giảm số shot AI và số lượt tạo lại. Chuyển động ảnh bằng FFmpeg cần người dùng chọn. |
| BALANCED | Chi phí, tham chiếu và thời gian có bằng chứng. |
| QUALITY | Ảnh tham chiếu, độ phân giải và lượt duyệt chất lượng. |
| CUSTOM | Người dùng chọn theo nhóm và tác vụ. |

Hồ sơ là lựa chọn điều phối và gợi ý tại Phase 13.1. Chưa có benchmark để chấm chất lượng tự động hoặc chuyển Cloud sang model khác.
