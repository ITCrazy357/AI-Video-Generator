# Âm thanh, lồng tiếng và phụ đề

Mở Timeline Editor, chọn dự án rồi mở **Âm thanh & Phụ đề**. Bảng dùng chung revision, playhead, Media và hàng đợi với Timeline.

## Lời thoại và take

- Chọn **Gợi ý từ storyboard** để đọc lời theo shot của phiên bản đã duyệt. Có thể thêm câu tay, tách tại đầu phát, hoặc gộp với câu kế tiếp cùng vai và ngôn ngữ. Mốc gợi ý được đánh dấu ước lượng.
- Lưu riêng lời đọc, văn bản phụ đề, vai, cảm xúc, ghi chú, tiếng, khoảng nghỉ và giọng. Thay lời tạo cảnh báo cho take thuộc câu và cue phụ đề liên kết. Take đã chọn và văn bản phụ đề cũ vẫn nằm trong revision.
- Bấm **Bật micro và thu** để trình duyệt xin quyền. Có đếm ngược và đồng hồ mức tín hiệu. Dừng để nghe lại, hủy hoặc lưu take. Nếu thiếu quyền, dùng tệp. Tệp gốc và WAV stereo 48 kHz làm việc được giữ riêng.
- Nghe A/B, chỉnh đoạn vào/ra, duyệt và khóa từng take. **Đặt take lên Timeline** áp dụng take được chọn sau khi kiểm tra thời lượng. Quay lại take cũ bằng cùng thao tác. Take dài cần chỉnh tốc độ 0,75–1,35, chỉnh mốc câu hoặc thu lại. Track/phiên bản đang khóa phải mở và lưu trước khi thay.
- Local nhập lời đọc từ bên ngoài. Các take Windows đã lưu vẫn đọc được. Trong xưởng thử, nhấn riêng **Tạo tín hiệu MOCK** để thử kỹ thuật. Tín hiệu MOCK là sóng âm. Có thể nhập AAC/M4A, MP3, WAV và bản thu WebM/OGG khi FFmpeg giải mã được.

## Trộn, phụ đề và xuất thử

- Trong **Bộ trộn**, vai track gồm âm gốc, thoại, lời dẫn, lồng tiếng, nhạc, hiệu ứng và môi trường. Có gain dB, pan, mute, solo, khóa, fade, tốc độ, loop nguồn tối đa 60 giây và keyframe gain. Chọn clip trên Timeline để sửa. Khi tách âm gốc, liên kết bám hình tránh phát hai luồng cùng lúc. Audio bám thời gian giữ mốc khi xóa dồn hình.
- Có thể chọn chỉ số luồng audio từ 0 khi nhập video hoặc tách âm một clip hình. Mục đo nguồn hiển thị luồng được FFmpeg phát hiện, LUFS và dBTP. Waveform chỉ nạp clip gần vùng đang hiển thị, đọc cửa sổ tối đa 300 giây và lưu cache trong RAM.
- Master hạ nhạc/âm nền theo vùng thoại đang bật. Có thể chỉnh mức hạ và thời gian vào/ra. Preset đề xuất -16 LUFS và -1,5 dBTP. FFmpeg đo lại MP4/WAV đầu ra đã giải mã. Đo bản premix cả khi chuẩn hóa tắt để đối chiếu trước/sau. Với tệp im lặng, loudness có thể rỗng.
- Preview trình duyệt dùng kế hoạch gain, fade, pan, solo và ducking chung. Chuẩn hóa, limiter và tín hiệu sau FFmpeg phải đánh giá qua WAV hoặc MP4 xuất thử. Seek và phát dùng một đồng hồ. Preview nạp tối đa hai clip sắp đến và dừng audio khi hình cần dữ liệu.
- Trong tab **Phụ đề**, nhập/tải SRT hoặc WebVTT UTF-8 theo ngôn ngữ, tạo từ mốc câu, sửa, tách, gộp, dịch nhóm và chọn vùng an toàn. Xem cảnh báo chồng, vượt hình, tốc độ đọc và văn bản cũ. Hộp **Xuất MP4** cho chọn ngôn ngữ hoặc tắt ghi vào hình. Nên lấy nguồn hình sạch vì chữ đã nằm trong pixel nguồn luôn còn.
- Trong **Xuất & bàn giao**, xuất WAV tổng và bảy WAV nhóm. Các tệp cùng mốc 0 và số mẫu. WAV nhóm đã áp dụng clip, track và ducking, trước gain, normalize và limiter của master. MP4 dùng H.264/AAC. FFmpeg nhận văn bản phụ đề như file ASS, và thực thi với danh sách đối số tách riêng.

## Dữ liệu và kiểm tra

Với FPS `num/den`, mốc mẫu tuyệt đối là `round(frame × den × 48000 / num)`. Chiều dài clip lấy từ hiệu hai mốc tuyệt đối. Ở 24 FPS, 12 giây dùng 576.000 mẫu, 13 giây dùng 624.000 mẫu và 5 phút dùng 14.400.000 mẫu/kênh. 9.000 frame ở 30000/1001 dùng 14.414.400 mẫu/kênh. AAC có thể có padding, WAV luôn được kiểm số mẫu.

Manifest `khung-hinh-audio-v1` ghim project, sequence, revision, FPS, document, kế hoạch mix, nguồn/checksum, cue, cảnh báo, kết quả và tệp xuất. **Đọc lại và kiểm tra nguồn** đối chiếu timeline đã lưu rồi cho tái dựng WAV từ đúng revision. Tệp JSON không chứa binary. Dùng Full backup để phục hồi sang một dự án khác, có ánh xạ lại ID media.

Kiểm tra ngoại tuyến bằng `node tests/phase09.mjs` từ gốc dự án. Chạy thêm `node tests/phase09-mix.mjs` để kiểm tra tách âm, ducking, im lặng, MP4 dọc và phục hồi WAV. Hai bộ dùng SQLite và media trong thư mục tạm. Có thể đặt `PW` trỏ playwright-core đã cài để chạy Chrome tự động. `tests/audio-sync.mjs` tạo và đo tín hiệu ba mốc, có thể chọn `FFMPEG_PATH` tới FFmpeg cục bộ. Giao diện tích hợp kiểm tra quyền Phase 04.1; Cloud STT, TTS, sinh nhạc và lip-sync chưa có adapter. Live Mode tắt trong phạm vi Phase 09.
