# Quản lý chi phí

usage_logs ghi một hàng cho mỗi lần thử. Đếm lượt theo project và operation. Ghi model, provider, rev, step, input_tokens, output_tokens, total_tokens, elapsed_ms, estimate, cost và metadata prompt. Khi thành công liên kết tới revision kết quả. Lỗi giữ revision đầu vào. Chỉ số token của mock ước tính bằng số ký tự chia 4 và làm tròn lên. Mock thường trả cost=0. Thiếu chi phí từ provider được lưu NULL và hiển thị chưa xác định.

Trước mỗi lần gọi, kiểm tra tổng các khoản cost đã biết cộng dự phòng estimate cho các lượt thiếu cost và dự phòng cho lượt mới. Mặc định ngân sách 2 USD, dự phòng 0,1 USD mỗi lượt, ngưỡng cảnh báo 80%, 8 lượt mỗi thao tác và 5 lần yêu cầu sửa trong một dự án. Chỉnh các giá trị trong Cấu hình. Đây là cơ chế giữ chỗ theo số nhập tay, không tính giá theo biểu phí hoặc bảo đảm hóa đơn tối đa. Cần đặt trần chi tiêu riêng phía nhà cung cấp.

Một yêu cầu có token UUID duy nhất, một chuỗi thao tác có operation UUID chung. Ghi GENERATING trước I/O rồi chuyển DONE, FAILED hoặc UNKNOWN. Không chạy song song hai lượt văn bản trên cùng dự án. Khởi động lại chuyển lượt dở thành UNKNOWN. Không tự gửi lại. Với yêu cầu thật chưa rõ kết quả, chặn cùng bước cho tới khi đối soát. Chỉ đánh dấu thất bại sau khi đã xác nhận ở nhà cung cấp. Retry tự động chỉ dành cho lỗi mock rate hoặc unavailable được xác định, tối đa 2, mặc định 0.

Dữ liệu sử dụng được sao chép vào bản phục hồi có ID mới, giữ dấu copiedFrom trong meta. Không cộng tổng chi phí các dự án bản sao để suy ra hóa đơn. Sử dụng nhật ký phía nhà cung cấp để quyết toán. Không ghi HTTP header hoặc khóa vào bảng này.
