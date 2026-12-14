# Bàn giao từ Sản xuất và Kiểm tra chất lượng

Tạo Timeline từ version storyboard thông qua Video Assembly Manifest 1.0 của Phase 06. Chọn take hiện hành và sử dụng video đã trim. Không cộng trim của generation lần nữa. Shot thiếu được biểu diễn thành vùng giữ chỗ. QC dùng Quality Approval Manifest 1.0 để hiển thị trạng thái READY_FOR_TIMELINE, NEEDS_REVIEW, NEEDS_REPAIR, MISSING_VIDEO hoặc OUTDATED. Nếu nguồn đã đổi sau khi nạp, đối chiếu lại khi mở và xuất.

Timeline lưu project, sequence, revision, board nếu có, media ID và nội dung track. Người dùng có thể thay clip từ kho. Khi take chưa được duyệt hoặc có vùng thiếu, cần xác nhận xuất nháp. Xác nhận này không đổi trạng thái QC. Báo cáo và take nguồn vẫn giữ trong Phase 06–07.

Có thể tải JSON bản dựng, SRT các track hiện và MP4 từ hàng đợi. JSON tham chiếu ID nội bộ, không chứa nội dung tệp. Để di chuyển dự án, dùng Full backup có timeline media, các revision, render và take; các ID nguồn được ánh xạ từ dự án cũ sang dự án mới. Phase 09 có thể tiếp tục chọn âm thanh và lồng tiếng trên các track đã có.



## Bàn giao Audio Mix Manifest
Manifest v1 bổ sung FPS phân số, số mẫu 48 kHz, liên kết nguồn và checksum, cue/take, timeline snapshot, kế hoạch gain/fade/ducking và kết quả render. Đọc lại kiểm tra snapshot cùng project/revision và hash nguồn. Chuyển kho dùng Full Backup. Quyền và trạng thái QC tiếp tục lấy từ bản người dùng đã duyệt.

