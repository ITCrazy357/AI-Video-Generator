# Prompt cho Text AI

Tác vụ cũ dùng template theo thư mục `prompts/`. Mỗi yêu cầu mới ghi tên và version. `backend/text/intelligence.mjs` bổ sung schema, token budget, phạm vi ngữ cảnh và chỉ dẫn riêng cho hồ sơ nhân vật, môi trường, shot, visual/motion prompt, chương và sửa một cảnh. Dữ liệu brief, kịch bản nhập, trường người dùng và thông tin thư viện nằm ở thông điệp dữ liệu. Phần chỉ dẫn hệ thống giữ riêng.

Màn hình xác nhận hiển thị thông điệp thực sự được đưa vào yêu cầu và schema. ID có ảnh hưởng đến dự án, công đoạn, file, quyền hoặc ngân sách luôn đến từ backend. Prompt đề xuất lưu theo revision, người dùng có thể chỉnh và khóa từng prompt trước khi chuyển sang storyboard. [Schema và kết quả](../archive/STRUCTURED_OUTPUTS.md)
