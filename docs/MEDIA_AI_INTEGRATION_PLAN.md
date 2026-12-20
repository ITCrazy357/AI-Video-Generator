# Phạm vi tích hợp media 13.4

Đã đối chiếu tài liệu công khai, chưa dùng tài khoản thật. Nguồn hợp đồng chính là `backend/ai/registry.mjs`, `story-openai.mjs`, `veo.mjs` và `story-gateway.mjs`. Không khôi phục danh sách nhà cung cấp ứng viên từ các bản cũ.

| Tác vụ | Hợp đồng dùng để kiểm thử | Dự toán |
| --- | --- | --- |
| [GPT-6.1 Terra](https://developers.openai.com/api/docs/models/gpt-6.1-terra) | OpenAI trực tiếp, Chat Completions, JSON Schema, tối đa 12.000 token đầu ra trong luồng kể chuyện | Giữ dự phòng đầu vào theo mức ghi cache 1,25 USD mỗi triệu token, đầu ra 5 USD, đọc cache 0,05 USD. Số byte đầu vào cộng biên dự phòng là ước tính. |
| [GPT Image 2.6 Flare](https://developers.openai.com/api/docs/models/gpt-image-2.6-flare) | [Generations và Edits](https://developers.openai.com/api/docs/guides/image-generation), PNG 720×1280 hoặc 1280×720, tối đa 4 ảnh tham chiếu PNG/JPEG được chọn | 5 USD cho văn bản vào, 8 USD cho ảnh vào và 30 USD cho đầu ra mỗi triệu token. Tạm dự phòng 4.096 token mỗi ảnh. Phí thực có thể khác. |
| [Veo 3.1](https://docs.cloud.google.com/gemini/platform/models/veo/3-1-generate?hl=en) | Google Cloud, veo-3.1-generate-001, us-central1, 720p 24 FPS, 4/6/8 giây, 9:16 hoặc 16:9. [Ảnh đầu](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/rest/Shared.Types/VideoGenerationModelInstance), [generateAudio=false](https://docs.cloud.google.com/gemini-enterprise-agent-platform/reference/rest/Shared.Types/VideoGenerationModelParams), prompt tiếng Anh | [Bảng giá](https://cloud.google.com/model-garden/pricing) ghi 0,20 USD theo count cho video không tiếng. Chưa xác minh quy đổi theo giây với tài khoản. Khóa thao tác tạo theo mặc định. |

Chỉ khi chủ tài khoản xác minh đúng quyền, hạn ngạch, SKU và đơn giá **0,20 USD mỗi giây** mới có thể đặt KH_VEO_CONFIRMED_PROJECT trùng KH_GOOGLE_PROJECT và KH_VEO_USD_PER_SECOND bằng `0.20` trên máy chủ rồi mở lại launcher. Hai giá trị này là xác nhận thủ công, không truy vấn hóa đơn. Nếu đơn vị khác hoặc chưa rõ, để trống. Vẫn dùng được clip nhập, dựng ảnh tĩnh và hai cách xuất.

Veo dùng predictLongRunning rồi [fetchPredictOperation](https://docs.cloud.google.com/gemini/platform/models/video/generate-videos-from-references). Lưu mã tác vụ vào Ledger. Chỉ nhận MP4 nội tuyến, kiểm frame, FPS và kích thước, lưu vào kho nguồn của dự án. Bản mới chờ người dùng duyệt. Mất kết nối sau gửi giữ UNKNOWN và khoản dự phòng. Phí chưa xác nhận không được tự ghi bằng 0.
