# Khung Hình Design System

Giao diện xưởng giữ logo khung phim và điểm nhấn hổ phách của Khung Hình. Nền than xanh phân cấp giữa mặt làm việc, thanh điều hướng và bộ điều khiển. Hành động chính, mục đang mở và trạng thái focus dùng hổ phách. Màu xanh lá, vàng, đỏ và xanh dương mô tả nhóm trạng thái, đi kèm nhãn văn bản.

| Token | Giá trị chính |
| --- | --- |
| Nền, thanh bên, bề mặt | `#111318`, `#16191f`, `#1b1e25` |
| Bề mặt nổi, đường viền | `#232730`, `#363c48` |
| Nhấn, chữ trên nền nhấn | `#ffca82`, `#24180b` |
| Chữ chính, chữ phụ, chữ giảm nhấn | `#f5f2ec`, `#c3c7d0`, `#a1a8b7` |
| Khoảng cách | Bội số 4 px |
| Kiểu chữ | Segoe UI Variable, Segoe UI và system-ui cho giao diện. Consolas hoặc Liberation Mono cho timecode |
| Kích thước chạm | 44 px cho thành phần dùng chung khi thiết bị báo con trỏ thô |

Token nền tảng đặt ở `frontend/common/design.css`. Các trang dùng tiếp biến tương thích qua `shell.css`. Một số CSS nghiệp vụ và màu track đã tồn tại được giữ để bảo toàn kết quả hiển thị các trạng thái chuyên biệt.
