# Provider hình ảnh

creative.mjs khai báo ImageProvider với capabilities, adapt(prompt) và generate(prompt, options). Hợp đồng trung lập dùng text và sources. Adapter mới phải tự khai báo hỗ trợ textToImage, imageToImage, multipleReferences, characterReference, styleReference, editing, inpainting, seed, aspectRatio, resolution và batch. Mặc định mọi cờ đều tắt. Đối chiếu capability trước khi chuyển tham số cho model, không tự đổi model hoặc gửi ảnh.

MockImageProvider chỉ dựng bảng chữ MOCK bằng Canvas. Có thể truyền width và height để chọn kích thước, tỷ lệ. Không mô phỏng khả năng hiểu hoặc chỉnh ảnh. MockAnalysisProvider chỉ tạo gợi ý từ văn bản cục bộ. Không có SDK hoặc model cần tải. Adapter cloud như OpenAI Image, Gemini Image và adapter local như ComfyUI, FLUX hoặc Stable Diffusion để Phase 13 lựa chọn và benchmark.

Trong Prompt hình ảnh, chọn chủ thể, loại ảnh, bản duyệt và cảnh. Chỉnh máy quay, ánh sáng, bấm Dựng lại từ metadata. Xem nguồn, sửa văn bản, sao chép, lưu phiên bản hoặc xuất TXT. Nguồn mô tả thời điểm dựng, không tự thay đổi theo phần sửa tay. Tên ảnh tham chiếu được dùng làm mô tả. Chỉ sử dụng văn bản, chưa gửi pixel cho provider.
