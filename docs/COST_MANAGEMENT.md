# Chi phí văn bản • Phase 03.1

Cấu hình hiển thị số lượt, token vào, ra, tổng, thời gian xử lý, model và ngân sách theo dự án. Mỗi hàng nhật ký tương ứng một lượt. Mock mô phỏng token theo độ dài. Số liệu thiếu hiển thị riêng.

| Khoản | Cách tính |
| --- | --- |
| Ước tính | Đơn giá prompt từ /models/user nhân số ký tự đầu vào và schema chia 4 làm tròn lên, cộng đơn giá completion nhân trần token đầu ra. Không có giá thì NULL |
| Dự phòng | Lấy số lớn hơn giữa mức nhập tay và ước tính. Tối thiểu mặc định 0,10 USD. Với dữ liệu cũ dùng estimate cũ như dự phòng |
| Thực tế | usage.cost do provider trả về, kể cả khi nội dung bị từ chối do sai schema. Nếu thiếu thì NULL. Mock thông thường bằng 0 |
| Còn lại | Ngân sách trừ tổng chi phí đã biết và khoản giữ cho các lượt chưa rõ |

Không gắn cố định giá token. Ước tính có thể sai do tokenizer, cache, phụ phí, endpoint và thay đổi giá. Không cộng thêm dự phòng khi đã biết thực tế. Khi không có cost, hệ thống giữ dự phòng kể cả lỗi chưa rõ. Đối soát tại [OpenRouter Activity](https://openrouter.ai/activity). Nguồn [usage.cost](https://openrouter.ai/blog/llm-cost-per-customer/). Không coi ngân sách nội bộ là giới hạn hóa đơn của provider.

Dự án mới mặc định 0,50 USD, ngưỡng 80%. Khi kích hoạt Live dùng 1 lượt mỗi thao tác và 0 retry. Không sửa ngân sách dự án cũ khi nâng cấp. Dùng Áp dụng mức thử 0,50 USD để chủ động đổi. Mỗi generation ghi usage_logs trước khi gửi, trạng thái GENERATING, DONE, FAILED hoặc UNKNOWN. Token UUID chống gửi lặp, operation gom các bước. Mỗi dự án chỉ có một generation đang chạy. Timeout, hủy hoặc khởi động lại khi chưa có kết quả phải đối soát trước khi thử tiếp. Chỉ xác nhận thất bại khi đã có bằng chứng. Retry tự động chỉ có cho hai lỗi mock đã biết nếu cấu hình.

Bản phục hồi có thể chứa nhật ký được sao chép có copiedFrom trong meta. Không cộng các bản sao để suy ra hóa đơn.

## Phase 04.1

[Chi phí và hạn mức](http://127.0.0.1:4286/api-settings.html#cost) tổng hợp usage_logs theo provider và model, bỏ hàng copiedFrom, hiển thị số lượt chưa rõ chi phí riêng. Không tự gọi provider để cập nhật. Số dư và hạn mức thuộc lần kiểm tra gần nhất nếu nhà cung cấp trả về. Không dùng số liệu nội bộ để suy ra hết quota Cloud. Hành động bị guard từ chối trước khi gửi không ghi usage hay giữ tiền. Lỗi sau khi đã gửi được ghi theo quy tắc trên. Không tự retry sau khi cấu hình.
