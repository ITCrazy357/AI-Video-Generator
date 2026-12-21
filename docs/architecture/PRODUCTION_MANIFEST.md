# Production Manifest 1.0

Tệp JSON là hợp đồng bàn giao, xây dựng bởi manifest trong production.mjs. Mẫu (`examples/phase05/manifest.json`, tệp thử trên máy).

| Trường | Ý nghĩa |
| --- | --- |
| projectId, scriptVersion, storyboardId, storyboardVersion | Nguồn chính xác trong SQLite |
| output, scenes | Tỷ lệ, FPS, giới hạn clip và cảnh kịch bản |
| shots | ID và thứ tự, scene, timing, camera, layout, assets, depends, first, last, refs, prompts, settings, âm thanh và trạng thái |
| images | ID, SHA-256, MIME và kích thước ảnh đã dùng |
| summary, validation | Tổng thời lượng và kết quả kiểm tra |
| approval, contentReady, providerReady | Duyệt, khả năng bàn giao nội dung và trạng thái nhà cung cấp |

validateManifest kiểm tra phiên bản, nguồn, ID shot, liên kết cảnh, mốc frame, trim, prompt chính, tổng và mẫu dữ liệu nhạy cảm. Bản nháp vẫn xuất được. Không dùng để gửi khi contentReady khác true. providerReady hiện là null, cần kiểm tra riêng trước khi sản xuất. Không chuyển khóa hay cấu hình bí mật. Vẫn phải xem lại dữ liệu người dùng tự nhập trước khi chia sẻ.

Tài sản và prompt ghi theo phiên bản cùng nội dung. Ảnh được tham chiếu bằng ID. Giữ bản sao lưu đầy đủ kèm media để phục hồi. JSON độc lập không chứa các byte ảnh. Khi nhập vào hệ thống khác cần ánh xạ lại ID và kiểm tra hash.
