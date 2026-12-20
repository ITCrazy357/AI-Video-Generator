# Kiến trúc giao diện Phase 12

| Vị trí | Trách nhiệm |
| --- | --- |
| `frontend/common/design.css` | Token, focus, button, badge, empty state và dialog |
| `frontend/common/shell.css`, `shell.js` | Thanh bên, breadcrumb, chế độ, tìm màn hình và điều hướng dạng drawer |
| `frontend/local/home` | Dashboard, dự án, quản lý phân cảnh của editor cũ |
| `frontend/local/pipeline` | Wizard, tóm tắt kiểm tra đầu vào và monitor 22 công đoạn trong 8 nhóm |
| `frontend/local/timeline` | Panel chỉnh độ rộng, timeline, trình âm thanh và xuất MP4 |
| `frontend/portfolio-entry.html`, `frontend/demo/entry.css` | Trang giới thiệu và mở phiên |
| `frontend/demo/portfolio.*` | Demo rút gọn và tour |

Shell sinh điều hướng từ danh mục tĩnh và chuyển dự án qua tham số `id`. Các đường dẫn trong xưởng dùng URL tương đối để giữ tiền tố Demo. Trang dự án vẫn lưu qua hợp đồng revision cũ. Ý tưởng đang chuyển sang Pipeline nằm trong sessionStorage của tab và được bỏ khi đã lưu lần sản xuất.

Router giữ allowlist tệp cụ thể và dùng chung tài nguyên CSS công khai qua đường dẫn chính xác. Landings chỉ nạp CSS, poster và video từ cùng nguồn. Docker Demo rút gọn chép tài nguyên công khai tường minh. SQLite, PostgreSQL, FFmpeg và dữ liệu nghiệp vụ tiếp tục theo cấu trúc Phase 11.11.
