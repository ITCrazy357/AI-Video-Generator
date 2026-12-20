# Bàn giao Phase 12

## Audit giao diện trước khi sửa

Mốc đối chiếu là `0cb3759b302cb22be0092612129c6749272128b7`. Dashboard cũ trộn thao tác dự án, thiết lập ý tưởng và chỉnh từng cảnh ngay từ màn hình đầu. Thanh đầu trang dùng nhiều hàng khi nhãn dự án dài. Xưởng tự động đặt toàn bộ trường bên cạnh danh sách phẳng. Các màn hình có cách đánh dấu trang hiện tại và kích thước điều khiển khác nhau. Trang Portfolio cũ chỉ có lời giới thiệu và hai nút, chưa cho người xem thấy sản phẩm trước khi mở phiên.

Thiết kế giữ logo, vùng làm việc nền tối và nhấn hổ phách. Trên Dashboard, hành động bắt đầu đặt trước các luồng đang thực hiện. Trong trình dựng, video và track giữ phần diện tích lớn nhất. Chỉ hiển thị thiết lập theo công đoạn hoặc nhu cầu hiện tại.

## Phạm vi chức năng

| Không gian | Luồng được bảo toàn và thay đổi |
| --- | --- |
| Dự án | Tạo, lọc, tìm, đổi tên, nhân bản, lưu trữ, thùng rác, phục hồi, backup, nhập/xuất JSON, phiên bản, tác vụ và autosave. Thêm lưới, danh sách, sắp xếp, và menu từng dự án |
| Xưởng tự động | Brief, mẫu, đầu vào có sẵn, kiểm quyền, preflight, ước tính, duyệt, dừng, tiếp tục, thử lại, tạo lại, SSE và ZIP. Chia sáu bước cấu hình và tám nhóm công đoạn |
| Xưởng biên kịch | Viết tay, AI qua quyền hiện có, nội dung cảnh, khóa, lời thoại, lịch sử, đối chiếu và duyệt. Thêm mục lục cảnh và chế độ tập trung |
| Nhân vật và tài sản | Hồ sơ, liên kết cảnh, thuộc tính, khóa, phiên bản, ảnh tham chiếu, prompt và đối soát tính nhất quán. Điều hướng danh mục riêng với thanh bên chung |
| Storyboard | Lưới, danh sách, xem tập trung, Animatic, thumbnail, first/last frame, Visual Shot Designer, undo, redo, duyệt và export. Tiếp tục phân trang 12 thẻ |
| Sản xuất | Shot, preview, prompt, reference, giao việc, nhập clip, so sánh, tạo lại, khóa take, QC và Rough Cut. Dùng thanh điều hướng và token chung |
| Chất lượng | Bộ lọc, lỗi kỹ thuật, phân tích Local, Mock Vision, so sánh khung hình, quyết định người duyệt và xuất báo cáo. Giữ định dạng in |
| Timeline và âm thanh | Cut theo frame, track, thu/nhập âm thanh, trộn và phụ đề. Thêm panel điều chỉnh, nút vừa chiều rộng, chế độ tập trung, phím Y/M và ngữ cảnh audio/export |
| Xuất | Giữ preset, queue, thông số, xuất MP4/WAV/phụ đề và ZIP Pipeline. Bổ sung lựa chọn preset trực quan, tỷ lệ và thông tin dung lượng tệp |
| Quản lý API | Giữ nhóm, luồng quyền, nhập khóa dạng password, kiểm tra, usage và chi phí. Điều hướng mở nhóm dưới dạng thẻ riêng để giữ dữ liệu đang chỉnh |
| Portfolio | Hai lựa chọn phiên, giới hạn, cách ly, Demo rút gọn và tour 9 bước. Bổ sung media mẫu, ảnh Timeline thử, quy trình và liên kết GitHub |

## Các giới hạn còn lại

- Dashboard hiển thị preview và video hoàn thành của dự án đang mở. Chưa có thumbnail lập chỉ mục cho toàn thư viện hoặc màn hình tổng hợp tất cả tác vụ đang chạy.
- Trình tạo nhanh dùng mẫu thông số và TXT. Các nguồn nhiều định dạng được chọn trong Xưởng tự động hoặc module có trách nhiệm tương ứng.
- Timeline âm thanh và thuộc tính trên điện thoại dùng các vùng có thể đóng mở. Chưa chuyển tất cả inspector nghiệp vụ sang một drawer chung.
- Một số màn hình dùng tiếp cơ chế CSS, confirm và dialog theo từng module. Các mặt kiểm thử chưa có, gồm đọc màn hình thực và mọi trạng thái render đặc biệt, cần được xem như phần nghiệm thu còn mở.

[Hướng dẫn sử dụng](../user-guide/USER_FLOWS.md) · [Kiểm thử](PHASE12_TESTING.md) · [Hiệu năng](../development/UI_PERFORMANCE.md)
