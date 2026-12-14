# Quy tắc làm việc với Khung Hình

- Đọc PROJECT_CONTEXT.md, ROADMAP.md và PROGRESS.md trước khi sửa. Kiểm tra lại hiện trạng mã và môi trường. Ưu tiên yêu cầu mới nhất của người dùng.
- Giao tiếp bằng tiếng Việt. Kiểm chứng giả định, phản biện bằng dữ kiện và hỏi khi thiếu thông tin quyết định. Phân biệt điều đã quan sát, suy luận và đề xuất.
- Làm theo từng phase. Giữ tính tương thích với dự án đã lưu và các chức năng đang chạy. Tránh viết lại kiến trúc khi sửa lỗi cục bộ.
- Không gắn cứng nhân vật, thể loại hoặc phong cách vào logic chung. Giữ ví dụ riêng trong dữ liệu mẫu.
- Không xóa hay ghi đè dữ liệu người dùng. Dùng hồ sơ trình duyệt tạm và tệp riêng khi kiểm thử. Bảo vệ demo, output và localStorage. Khi thay đổi định dạng cần có cách đọc dữ liệu cũ và phương án khôi phục.
- Mặc định kiểm thử ngoại tuyến. Trong Phase 01 không hỏi khóa, không gọi AI trả phí. Các phase sau chỉ chạy có phí khi được cho phép rõ ràng. Không đưa khóa vào mã, log, JSON, ảnh chụp hay tài liệu. Không tự gửi lại tác vụ có thể đã tính phí.
- Giữ máy chủ trên loopback, kiểm tra nguồn yêu cầu và giới hạn đường dẫn media. Dùng đối số tách biệt khi gọi FFmpeg.
- Kiểm tra cú pháp và chạy lại luồng liên quan sau khi sửa. Xem cách chạy trong PROGRESS.md. Ghi rõ dữ liệu đầu vào, kết quả, lỗi còn lại và giới hạn kiểm chứng. Không dùng demo để kết luận về chất lượng AI.
- Cập nhật PROGRESS.md sau mỗi đợt làm việc, cập nhật bối cảnh và lộ trình nếu thay đổi. Không đưa binary công cụ, dữ liệu riêng hay phim thử vào Git.
