# Adapter tạo video

VideoProvider công bố khả năng, xác thực cấu hình và đầu vào, dự toán, chạy tác vụ, kiểm tra trạng thái, hủy, lấy kết quả, chuẩn hóa và ánh xạ lỗi. Adapter cục bộ không có ID tác vụ ngoài. Poll trong kiểm thử là đối soát cùng job nội bộ.

| Chế độ | Adapter | Khả năng hiện có |
| --- | --- | --- |
| LOCAL_RENDER | LocalFFmpegProvider | Một hoặc nhiều ảnh với tĩnh, pan, zoom, Ken Burns, fade, crossfade |
| MANUAL_IMPORT | ManualImportProvider | Giải mã video từ kho, giữ nguồn và chuẩn hóa frame/âm thanh |
| MOCK_GENERATION | MockVideoProvider | Tạo MP4 thực có nhãn MOCK, thời gian, scene, shot, độ phân giải và timecode. Kịch bản lỗi chọn trong inspector |
| TEXT_TO_VIDEO, IMAGE_TO_VIDEO, FIRST_LAST_FRAME, REFERENCE_TO_VIDEO, VIDEO_TO_VIDEO, VIDEO_EXTENSION | NOT_IMPLEMENTED | Chuẩn bị contract và mở đúng tab quyền Video AI |

Veo, Kling, Seedance, Runway, Luma, Hailuo, OpenRouter Video và các local inference engine có trạng thái NOT_IMPLEMENTED. Chưa đo năng lực hoặc giá model. Seed, negative prompt và yêu cầu model được giữ ở snapshot. Plan và take ghi chú khi adapter local không thực thi chúng. Có thể lập kế hoạch Cloud trước khi cấu hình API. Chuyển chế độ Mock phải là lựa chọn của người dùng.
