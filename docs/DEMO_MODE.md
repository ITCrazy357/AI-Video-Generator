# Portfolio Demo Mode

Chạy `APP_MODE=demo` và truy cập cùng origin với cổng backend. Có thể dùng môi trường `test` khi chạy song song với Local để bỏ qua `.env` gốc. Đặt `PORT=4287` cho Demo và giữ `HOST=127.0.0.1` khi dùng trên máy cá nhân.

| Trải nghiệm | Cách thực hiện |
| --- | --- |
| Dự án mẫu và bản nháp | Bản sao trong trình duyệt. Tối đa 6 dự án, cả kho 192 KiB. Có thể đặt lại từng trình duyệt qua Khôi phục Demo. |
| Ý tưởng và kịch bản | MockTextProvider trên server với dữ liệu khai báo rõ. Chỉnh cảnh và lưu thay đổi trong trình duyệt. |
| Nhân vật, bối cảnh và storyboard | Dùng module phân tích metadata và lập shot chung. Cho sửa hồ sơ, prompt, thứ tự shot. Lập lại storyboard sau khi đổi kịch bản. |
| Video và Quality Control | Queue mô phỏng bằng trạng thái theo thời gian. Clip phát từ danh sách công khai. QC kiểm liên kết shot/prompt trên bản nháp và hiển thị một ví dụ nhận xét MOCK. |
| Timeline và xuất | Engine frame, player, trim/tách/xóa, chỉnh caption, nghe âm có sẵn, xuất JSON/SRT thật trên browser. |
| Phục hồi | Server restart không ghi đè kho trình duyệt. Khi browser từ chối localStorage hoặc vượt quota, tab giữ bản nháp trong RAM và thông báo trước. |

LocalStorage chỉ lưu JSON có mốc và ID, không nhúng media. Dùng các profile trình duyệt riêng để có không gian độc lập. Các tab của cùng profile chia sẻ cùng kho khi tải lại. Ghi đồng thời trên hai tab Demo có thể giữ dữ liệu từ lần ghi sau cùng. Local vẫn dùng kiểm revision phía backend.
