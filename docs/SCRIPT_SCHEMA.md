# Schema biên kịch

Nguồn chuẩn là backend/text/schema.mjs. Bản xuất máy đọc được tại docs/script-schemas.json, tập hợp các JSON Schema theo tên. Mọi trường khai báo đều bắt buộc, không nhận trường ngoài. Dùng chuỗi rỗng hoặc mảng rỗng cho nội dung không áp dụng. Bộ kiểm tra nội bộ chỉ hỗ trợ phần JSON Schema đang dùng gồm type, properties, required, additionalProperties=false, items và enum.

| Kiểu | Nội dung chính |
| --- | --- |
| CreativeBrief | Tiêu đề, đề tài, ý tưởng, nguồn, loại, thể loại, nền tảng, khán giả, giây, tỷ lệ, hình ảnh, cách kể, ngôn ngữ, giọng điệu, cảm xúc, sáng tạo, thoại, dẫn, số vai, kết, bắt buộc, tránh, yêu cầu khác |
| GeneratedIdea | id, title, logline, synopsis, genre, hook, audience, impact, usp, duration, visualStyle, difficulty, sceneCount |
| StoryOutline | title, direction, beats và factChecks |
| Screenplay | Tiêu đề, tóm tắt, định hướng, chủ đề, nhân vật, bối cảnh, cấu trúc, hook, thân bài, xung đột, cao trào, giải quyết, kết, CTA, scenes, tổng giây, dữ kiện cần kiểm chứng |
| ScriptScene | sceneId, sceneNumber, title, narrativePurpose, startTime, endTime, duration, location, timeOfDay, characters, action, emotion, dialogue, narration, visualDescription, cameraSuggestion, soundEffects, backgroundMusic, transition, continuityNotes |
| Dialogue và Narration | Người nói và câu thoại trong speaker, line. Lời dẫn riêng trong text |
| ScriptReview | Điểm chung và tiêu chí, lý do, vấn đề, đề xuất, ID cảnh liên quan |
| ScriptRevision | reason và script hoàn chỉnh để xem trước |

Scene là đơn vị kể chuyện. Shot là cú máy hoặc clip của luồng dựng. Không có ánh xạ tự động giữa hai đơn vị trong Phase 03. Không ép cảnh vào 4, 6 hay 8 giây.

## Kiểm tra

- Brief nhận 0 giây để tự chọn hoặc tối đa 7200 giây. Số vai −1 tự chọn, 0 không có vai, tối đa 100. Mức sáng tạo 0–100. Thoại và dẫn nhận auto, yes, no.
- Từ 1 đến 500 cảnh. ID riêng, số thứ tự từ 1, bắt đầu ở 0, kết thúc khớp tổng, không chồng hoặc bỏ trống, sai số dưới 0,001 giây. Thời lượng mỗi cảnh dương.
- Người nói phải hiện diện trong cảnh và danh sách tổng. Kiểm tra tốc độ đọc bằng ngưỡng 3 đơn vị tách khoảng trắng mỗi giây. Đây là ước lượng thô, không đo bằng giọng thật.
- Nháp chỉnh tay có thể chưa khớp tổng mục tiêu. Khi nhận đầu ra model và khi duyệt, kiểm tra cả mục tiêu, giới hạn lời, hành động, số vai và đánh dấu dữ kiện cần kiểm chứng theo từ khóa. Không xác minh nguồn hoặc sự thật tự động.
- Kiểm tra khóa bằng so sánh toàn cảnh, gồm thời gian. Không chấp nhận AI đổi nội dung khóa, kể cả qua chỉnh sửa toàn bài. Dữ liệu sai giữ nguyên revision hợp lệ.
- Bản xuất minh họa tại examples/tieng-rao.json. scripts.doc.studio.script giữ kịch bản. scripts.doc.shots vẫn là dữ liệu sản xuất cũ.

## Biên giao tiếp Phase 03.1

Gửi response_format.json_schema strict. Kiểm tra supported_parameters của model và require_parameters. Schema dùng kiểu đơn giản, mọi khóa required, additionalProperties=false, không gửi extension. Scene ID không có khoảng trắng ở hai đầu, dài tối đa 100 ký tự. Chỉ nhận phản hồi stop có nội dung, từ chối refusal, content_filter, length và lỗi JSON. Kiểm tra ngữ nghĩa phía máy chủ trước transaction. Chưa thử toàn bộ schema trên endpoint thật.

## Phase 03.1 • AI văn bản

OpenRouter dùng JSON Schema strict với require_parameters. Kiểm tra kiểu, enum, trường bắt buộc và trường thừa. Chỉ nhận nội dung hoàn chỉnh, loại length, content_filter, refusal, phản hồi trống và JSON lỗi. Kiểm tra ID cảnh không trắng, tối đa 100 ký tự, thời lượng, trục thời gian, tham chiếu vai và thoại. Lỗi không thay bản hợp lệ. Giữ cấu trúc kịch bản hiện có.

## Phase 04

Giữ nguyên schema kịch bản. Phần tài sản lưu ngoài script theo project, rev và sceneId của bản APPROVED. Các thay đổi hồ sơ không sửa bản duyệt.
