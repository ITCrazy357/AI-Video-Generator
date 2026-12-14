# Quản lý prompt

Mỗi bước dùng prompts/<bước>/v1.1.json. Bộ nạp backend/text/prompts.mjs chỉ đọc tên bước trong danh sách cho phép. Có thể sửa nội dung JSON mà không thay logic gọi API. Tăng version khi thay đổi, lưu lại bản cũ trong quản lý mã nguồn. Ứng dụng đọc lại tệp theo từng lần gọi.

| Bước | Vai trò | Đầu ra |
| --- | --- | --- |
| ideas | Idea Generator | Ideas |
| direction | Creative Director | Direction |
| outline | Creative Director | StoryOutline |
| screenplay | Screenwriter | Screenplay |
| dialogue | Dialogue Writer | Screenplay |
| continuity | Continuity Checker | ScriptReview |
| review | Script Critic | ScriptReview |
| revision | Script Editor | ScriptRevision |

Mỗi tệp có name, version, purpose, inputVariables, outputSchema, system và mapping. Chỉ dẫn tin cậy chỉ nằm trong system. Brief, lựa chọn, kịch bản, lệnh sửa và các biến khác được ánh xạ vào một thông điệp user dưới dạng JSON. Tránh đưa dữ liệu người dùng vào tệp mẫu. Phiên bản prompt và tên vai trò nằm trong studio.meta và usage_logs.meta.

Trước khi thay đổi, kiểm tra tên schema trong backend/text/schema.mjs, tên biến có trong context của workflow.mjs và chạy tests/phase03.mjs. Mock không thực thi ngữ nghĩa prompt. Phải đánh giá riêng bằng phản hồi thật khi được phép.

Phiên bản 1.1 giữ nguyên 8 tệp v1 để đối chiếu. Bổ sung tiêu chí tiếng Việt tự nhiên, quan hệ xưng hô, mạch nhân quả, hook và kết, khả năng quay, giới hạn chỉnh sửa cục bộ. Không gắn nhân vật hoặc bối cảnh cố định. Chất lượng chưa được đo trên mô hình thật.

## Phase 03.1 • AI văn bản

Rà soát 8 mẫu v1.1, giữ v1 để đối chiếu. Chú ý tiếng Việt tự nhiên, lời thoại theo vai, mở đầu, quan hệ nhân quả, cảm xúc, cao trào khi phù hợp và kết thúc. Ưu tiên hành động có thể quay, vừa thời lượng, khả thi khi dựng video AI. Không buộc nhân vật hoặc bối cảnh cố định. Chất lượng thực tế chờ đánh giá bằng các bài trong LIVE_AI_TESTING.md.
