# Phạm vi tích hợp media 13.4.3

Đã đối chiếu tài liệu công khai, chưa dùng tài khoản thật. Nguồn hợp đồng chính là `backend/ai/registry.mjs`, `story-openai.mjs`, `kling.mjs` và `story-gateway.mjs`.

| Tác vụ | Hợp đồng dùng để kiểm thử | Dự toán |
| --- | --- | --- |
| [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) | OpenAI trực tiếp, Chat Completions, JSON Schema, tối đa 12.000 token đầu ra trong luồng kể chuyện | Giữ dự phòng đầu vào theo mức ghi cache 1,25 USD mỗi triệu token, đầu ra 5 USD, đọc cache 0,05 USD. Số byte đầu vào cộng biên dự phòng là ước tính. |
| [GPT Image 2.6 Flare](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare) | [Generations và Edits](https://developers.openai.com/api/docs/guides/image-generation), PNG 720×1280 hoặc 1280×720, tối đa 4 ảnh tham chiếu PNG/JPEG được chọn | 5 USD cho văn bản vào, 8 USD cho ảnh vào và 30 USD cho đầu ra mỗi triệu token. Tạm dự phòng 4.096 token mỗi ảnh. Phí thực có thể khác. |
| [Kling 3.0](https://kling.ai/document-api/apiReference/model/imageToVideo) | API trực tiếp tại Singapore. Một ảnh đầu đã duyệt, prompt tối đa 3.072 ký tự, 720p, 3–15 giây nguyên, 9:16 hoặc 16:9. Không tạo tiếng, không tự chia cảnh. | [Bảng giá API](https://kling.ai/dev/pricing) ghi 0,6 Unit/giây cho cấu hình này tại thời điểm đối chiếu. Người dùng xác nhận USD/giây theo gói hoặc giá trừ tiền trực tiếp. |

Theo [hướng dẫn API](https://kling.ai/document-api/guides/get-started/quick-start), backend dùng một API Key riêng với `api-singapore.klingai.com`. Kiểm tra bằng [GET /account/costs](https://kling.ai/document-api/apiReference/accountInfoInquiry), không lưu số dư hoặc thông tin gói. Bước này chỉ xác minh quyền đọc tài khoản. Thiếu giá vẫn được tra cứu nếu đã bật Live. Xem [hướng dẫn Cài đặt](../user-guide/AI_CONNECTION_MANAGEMENT.md).

Sau xác nhận, POST `/image-to-video/kling-3.0` gửi mô tả, ảnh đầu Base64 và token giao dịch làm external_task_id. Lưu mã Kling vào Ledger. GET `/tasks?task_ids=…` chỉ tra cứu khi người dùng chọn. So khớp mã, tải MP4 tối đa 128 MiB qua HTTPS từ CDN Kling được phép. Không theo chuyển hướng, gửi khóa sang CDN hay lưu URL có chữ ký. Kiểm kích thước, FPS, thời lượng và số frame trước khi nhập clip. Nếu nguồn đã thay đổi, giữ clip trong tư liệu. Người dùng duyệt bản mới.

Mất phản hồi sau gửi hoặc chưa rõ phí giữ UNKNOWN và khoản dự phòng. Lỗi tải giữ PENDING cùng mã để thử tra cứu lại. Không tự gửi lại, tự chuyển nhà cung cấp hoặc tự ghi phí bằng 0. [Mã lỗi Kling](https://kling.ai/document-api/api/get-started/error-codes) phân biệt gói đã hết với giới hạn tần suất.
