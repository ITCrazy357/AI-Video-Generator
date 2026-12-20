> **Local từ Phase 13.4** · Ưu tiên [Cài đặt và đối soát](AI_CONNECTION_MANAGEMENT.md) và [hợp đồng OpenAI cùng Veo](MEDIA_AI_INTEGRATION_PLAN.md). Các phần dưới mô tả các phase cũ. Luồng chọn nhiều dịch vụ và script Live cũ đã gỡ.

# Kiểm soát quyền AI • Phase 04.1

[Mở Quản lý API](http://127.0.0.1:4286/api-settings.html#overview) từ thanh bên. Trong Local, **Kết nối** mở thẳng AI văn bản. Chọn **Nâng cao** để đến nhóm khác, danh sách model, ngân sách và lịch sử. Các đường dẫn như `#text` và `#video` vẫn mở đúng nhóm. Việc mở trang không tự động thiết lập kết nối.

Với [launcher Local 13.3](AI_CONNECTION_MANAGEMENT.md), chỉ phiên có cookie và xác nhận hợp lệ mới được kiểm tra Cloud. Tắt Cloud gỡ phiên đã xác minh và hủy các dự toán đang chờ của phiên. Quyền thử kết nối không cho phép tự gửi nội dung.

## Luồng xử lý

1. ai-contract.mjs định nghĩa nhóm, capability, trạng thái và thông báo. ai-ui.js gọi POST /access op=check tới máy chủ loopback trước hành động AI. Không đưa khóa vào bước này. Backend kiểm tra lại trước khi đặt chỗ chi phí, tạo job hoặc gọi adapter.
2. Nếu bị chặn, một dialog duy nhất hiển thị thông tin nhóm, thao tác và nguyên nhân. Nhấn ESC hoặc Đóng để tiếp tục chỉnh sửa. Cấu hình API mở thẻ cùng nguồn, giữ nguyên tài liệu, dự án, scene, asset và dữ liệu chưa lưu ở thẻ gốc. Cần trình duyệt cho phép mở thẻ và giữ thẻ gốc. Không thể phục hồi bộ nhớ thẻ đã bị đóng.
3. Sau khi kiểm tra thành công, Quay lại và tiếp tục thông báo cho thẻ gốc cập nhật trạng thái rồi đóng thẻ cấu hình. Không tự gửi lại yêu cầu. Trên trang dựng, nút ý tưởng và viết chuyển sang Xưởng sau khi qua kiểm tra để dùng cùng luồng tạo văn bản và duyệt. Cần chủ động bấm tạo trong Xưởng.
4. Kiểm tra kết nối ghi lựa chọn vào phiên và có thể đọc thông tin xác thực khi adapter được phép. Lưu cấu hình chỉ lưu lựa chọn phiên, không tự kiểm tra hoặc phát sinh yêu cầu tính phí. Thay nhà cung cấp xóa ô nhập. Sau khi đổi model, kiểm tra lại. Không tự bật chế độ tạo nội dung có phí. Trước mỗi generation Cloud phải xác nhận đúng provider và model.
5. Chỉ tác vụ AI dùng guard. Tự soạn, quản lý dự án, tài sản, ảnh, tạo sheet, dựng prompt từ metadata, phân tích trường có cấu trúc, backup, JSON, SRT, FFmpeg và xem media vẫn chạy ngoại tuyến.

## Nhóm và khả năng

| Tab | Nhóm | Tác vụ đã khai báo | Khả năng hiện tại |
| --- | --- | --- | --- |
| text | TEXT_AI | ideas, direction, outline, screenplay, dialogue, continuity, review, revision | Mock. Adapter OpenRouter và OpenAI bị tắt ở máy chủ mặc định |
| image | IMAGE_AI | textToImage, imageToImage | Chỉ minh họa textToImage bằng Canvas MOCK |
| video | VIDEO_AI | generate, poll | Sao chép clip mẫu khi bật MOCK |
| audio | AUDIO_AI | speech | Chưa hỗ trợ kết nối |
| music | MUSIC_AI | music | Chưa hỗ trợ kết nối |
| lip-sync | LIP_SYNC_AI | sync | Chưa hỗ trợ kết nối |
| vision | VISION_AI | inspect | Chưa hỗ trợ kết nối |

## Thông báo

Chỉ ở Cloud, NOT_CONFIGURED, MISSING_API_KEY, INSUFFICIENT_CREDITS và QUOTA_EXCEEDED dùng nguyên văn câu dưới.

> Đã hết Token API, vui lòng nạp thêm hoặc đổi API khác để tiếp tục sử dụng

Dòng nguyên nhân cho biết tình trạng cụ thể. Không suy ra tài khoản hết tiền khi thiếu khóa. INVALID_API_KEY tương ứng lỗi xác thực. HTTP 402 báo thiếu số dư. Mã insufficient_quota, quota_exceeded hoặc billing_hard_limit_reached báo hết hạn mức. HTTP 429 thông thường là RATE_LIMITED. Timeout, lỗi mạng và dịch vụ là CONNECTION_ERROR. Quyền model hoặc model không phù hợp là MODEL_UNAVAILABLE. Adapter chưa có là PROVIDER_NOT_IMPLEMENTED. Không có dữ liệu số dư hiển thị chưa rõ. Hạn mức nội bộ của dự án độc lập với hóa đơn.

## Chế độ

- Cloud mặc định chưa cấu hình. KH_TEXT_LIVE tắt mặc định. Máy chủ đang chạy tắt Live. Không có tác vụ trả phí trong kiểm thử. Chỉ READY sau kiểm tra adapter thành công. Session cũ của dự án không tự cấp quyền.
- Local không đọc khóa. Nếu quản trị viên cấu hình KH_LOCAL_CATALOG_PORT từ 1024 đến 65535, Kiểm tra kết nối đọc GET http://127.0.0.1:PORT/models với timeout 3 giây và không theo redirect. Hợp đồng JSON nội bộ có mảng models chứa id và group là tên tab. Không quét cổng. Tìm thấy model vẫn cần adapter sinh nội dung tương ứng. LOCAL_READY dành cho adapter hoạt động trong tương lai.
- MOCK phải được chọn và lưu riêng trong từng tab nhóm ở khu vực kiểm thử. Không gọi dịch vụ ngoài. Harness hồi quy cũ chủ động đặt KH_AI_MODE=mock trên máy chủ thử. Chế độ này không làm các provider chưa tích hợp báo thành công.
- Trên Portfolio, máy chủ gắn chế độ theo phiên. Demo dùng Mock đã triển khai cho quy trình mẫu. Trong xưởng chỉnh sửa, mọi capability AI đã khai báo trả `MISSING_API_KEY` và câu “Cần cung cấp API key để sử dụng chức năng AI này.” API công khai từ chối lưu khóa và Live vẫn tắt. Tự soạn kịch bản, trích xuất dữ liệu có cấu trúc, lập storyboard cục bộ và FFmpeg chạy với quyền hiện có.

## Kiểm thử

Chạy riêng tests/phase04_1.mjs bằng Node với playwright-core theo PROGRESS.md. Dùng KH_HOME tạm, khóa giả và HTTP loopback. Xem [modal trang chủ](../examples/phase041/home-guard.png), [trang nhập](../examples/phase041/settings.png), [modal mobile](../examples/phase041/modal-mobile.png) và [cấu hình ảnh mobile](../examples/phase041/image-mobile.png).

## Phase 05

director và enhance dùng nhóm text. textToImage dùng image. inspect dùng vision. Hộp thoại mở nhóm tương ứng ở tab mới để giữ bản đang chỉnh. Khi chọn Mock, Director gợi ý nhịp, tối ưu văn bản dùng mẫu và ảnh chỉ là minh họa. Chưa có phân tích pixel. Mọi thao tác lập shot thủ công, tạo prompt local, Canvas, duyệt, dự toán, xuất và FFmpeg độc lập khóa.

## Phase 06

Chế độ Cloud gọi guard nhóm video với capability generate trước mọi thay đổi. Hộp thoại dùng thông báo tập trung và mở #video sang tab mới. Không có adapter Cloud thực thi. Khi quay lại cần người dùng chọn lại thao tác. FFmpeg, Mock do người dùng chọn, import, trim, xuất ZIP và Rough Cut không cần khóa.

## Phase 07

Quality Workspace gọi Vision Cloud qua guard vision/inspect. Hộp thoại mở #vision và giữ dữ liệu trang. Vision Mock là lựa chọn riêng, không chạy phân tích pixel và không góp điểm. Kiểm tra FFmpeg, preset, review, backup, sửa local và xuất không dùng khóa.



## Phase 09
Âm thanh cục bộ và Windows Speech không cần khóa. TTS/STT Cloud dùng nhóm audio; nhạc Cloud dùng music; đồng bộ môi dùng lip-sync. Khi bị khóa, lời báo và liên kết mở đúng cấu hình dùng giao diện quyền chung. Bảng Timeline, câu đang chọn và playhead giữ trong tab trước. Không tự gọi lại và chưa có adapter AI Cloud cho các tác vụ âm thanh.

