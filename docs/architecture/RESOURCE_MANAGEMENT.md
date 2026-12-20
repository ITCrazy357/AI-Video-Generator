# Theo dõi tài nguyên và khôi phục worker

Mở **Tài nguyên đang dùng** trong xưởng Local để xem CPU và RSS của tiến trình Node, dung lượng ổ đĩa, tệp tạm, FFmpeg, worker, hàng đợi, SSE và số kết nối database. Các mẫu được dùng lại trong 5 giây. Kho lớn giới hạn lần quét ở 2.500 mục và ghi nhãn số liệu lấy mẫu. Cháy ngân sách file descriptor được theo dõi qua số tài nguyên Node đang hoạt động. Chỉ số này không đại diện cho toàn bộ handle của hệ điều hành.

- Pipeline và hàng đợi clip giữ ngưỡng kiểm dung lượng trước khi nhận việc. Các worker dùng giới hạn của backend và giới hạn theo batch. Docker vận hành với giới hạn CPU và RAM từ container.
- FFmpeg được theo dõi theo tiến trình. Trình giám sát ghi cảnh báo khi im lặng 30 giây, dừng khi quá 120 giây không có tín hiệu và có hạn chót theo tác vụ. Nếu tiến trình chưa thoát sau tín hiệu dừng, backend gửi tín hiệu kết thúc sau hai giây.
- Khi đóng dịch vụ, bộ điều phối tắt lấy việc, đóng SSE và chờ worker giải phóng lease. Force stop dùng thời hạn lease để hoàn nguyên tác vụ chưa có kết quả. Worker chỉ công bố kết quả khi còn lease và chưa bị hủy.
- Tệp video và gói bàn giao được xác nhận lease trước khi đổi tên tệp. Công đoạn WAV phối toàn bộ stem vào tệp tạm trước, sau đó công bố cùng lượt. File filter và phụ đề dùng đường dẫn riêng cho từng lần giữ lease, để lượt cũ không sửa tệp làm việc của lượt mới.
- Nếu SQLite hoặc PostgreSQL bận tạm thời, heartbeat chờ lượt tiếp theo. Khi hết lease, worker khác có thể lấy lại theo trạng thái hiện hành. Kết quả chưa rõ đi qua đối soát.
- Dữ liệu chi tiết hệ thống chỉ mở trong Local. Portfolio giới hạn số phiên như cũ và kiểm sức chứa cgroup trước khi mở phiên mới trên Linux. Khi hết chỗ, Demo rút gọn tiếp tục mở. Phiên đang chạy giữ nguyên phạm vi quyền.

Tệp do thao tác nguyên tử tạo có hậu tố `.part` kèm UUID. Dùng `node scripts/pipeline-temp.mjs <KH_HOME>` để liệt kê tệp như vậy đã quá 24 giờ. Khi đã dừng ứng dụng, tùy chọn `--quarantine` chuyển tệp đủ điều kiện sang thư mục phục hồi. Media nguồn, take, bản render và backup đã công bố không đi qua thao tác này.
