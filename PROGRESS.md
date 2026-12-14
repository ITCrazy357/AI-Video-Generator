## Phase 01 đã hoàn thành

Đã đọc toàn bộ mã ban đầu gồm app.mjs, ui.js, index.html, Mo-ung-dung.cmd và hướng dẫn BAT-DAU.txt. Đã giải mã cả ba video mẫu. Thư mục chưa phải kho Git.

| Hạng mục thực chạy | Kết quả |
| --- | --- |
| Windows build 26200 | Node.js v22.23.2, FFmpeg 7.1 essentials, Chrome 158 |
| Khởi động | Chạy Mo-ung-dung.cmd với KHUNG_HINH_NO_BROWSER=1 để tự mở Chrome kiểm thử. GET http://127.0.0.1:4286/health trả HTTP 200 và {"hasFF":true}. Chưa thử Explorer tự mở trình duyệt mặc định |
| Giao diện | Chrome headless 1366×850 và 390×844, kiểm tra không tràn chiều ngang ở màn hình nhỏ. Ảnh trong output/phase01/desktop.png và mobile.png |
| Dự án | Tạo, tự soạn, sửa, tải lại, tạo bản 6 giây mỗi cảnh, chuyển về bản 4 giây và nhập JSON thành dự án riêng trong hồ sơ tạm |
| Xuất | output/phase01/kich-ban.json đọc lại được. phu-de.srt có ba câu tiếng Việt khớp các khoảng 0–4, 4–8, 8–12 giây |
| Ghép | output/dfd927a5-5ad6-4ee8-8bfd-64a49dad0742.mp4. H.264, 1280×720, 24 fps, đúng 12 giây, không tiếng. Chrome đọc được thời lượng. Toàn bộ 288 khung hình giải mã khớp ba clip theo thứ tự |
| Lặp lại | Ba MP4 cùng SHA-256 B9A522361B4FAA5C11A1DA191852459D607374DD11F503A44CA665D513535640. FFprobe kiểm tra bản 7f46dda3-8d33-4aa7-8a92-c5f76f6a59c3.mp4. Giữ cả ba tệp |
| Kiểm thử | node --check cho app.mjs và ui.js đạt. Bộ kiểm thử cuối không ghi nhận lỗi trang hoặc yêu cầu ngoài phạm vi GET nội bộ và POST /join |

## Lỗi đã xử lý

- NVM có Node nhưng chưa đặt mặc định. Launcher cũ chỉ kiểm tra sự tồn tại của lệnh. Launcher mới chạy kiểm tra phiên bản và tìm bản phù hợp trong NVM nếu cần. Không thay đổi PATH hay cấu hình NVM toàn máy.
- FFmpeg không có trong PATH. Đã đối chiếu SHA-256 với RECORD của gói imageio_ffmpeg có sẵn trong môi trường MoneyPrinterTurbo và sao chép bản độc lập thành ffmpeg.exe tại gốc dự án. FFprobe chỉ dùng để kiểm tra từ bản có sẵn trong @ffprobe-installer của máy.
- Tái hiện lỗi s.line?.trim is not a function khi nhập JSON chứa line dạng số. Đã kiểm tra kiểu dữ liệu trước khi thêm dự án, xử lý lời cũ khi xuất và kiểm thử trường hợp bị từ chối.
- CSS ghi đè thuộc tính hidden khiến nút dừng hiện dù đang rảnh. Đã sửa và thêm kiểm thử. Nới vùng chọn dự án và ô nhập khóa cho màn hình nhỏ.

## Cách chạy cũ của Phase 01 (đã thay thế, xem phía trên)

Nhấp đúp Mo-ung-dung.cmd và giữ cửa sổ mở. Nếu máy chủ đang chạy, dùng trực tiếp http://127.0.0.1:4286/. Dừng bằng Ctrl+C trong cửa sổ chạy máy chủ. Để kiểm thử tự động, mở PowerShell tại gốc dự án khi máy chủ đang chạy. Cần Chrome, playwright-core và ffmpeg.exe cục bộ. Ví dụ cho máy đã kiểm tra:

~~~powershell
$node = "$env:LOCALAPPDATA\Author Software\nvm\installs\v22.23.2\node.exe"
$env:PW = Get-Content "$env:LOCALAPPDATA\ms-playwright\.links\*" | Where-Object { Test-Path $_ } | Select-Object -First 1
& $node tests/phase01.mjs
~~~

PW là đường dẫn đến playwright-core đã cài trên máy, có thể trỏ trực tiếp đến gói đó. Mỗi lần chạy sinh một MP4 mới và cập nhật các tệp kiểm thử trong output/phase01. Không dùng thư mục này để lưu bản gốc của người dùng.

## Phạm vi và việc tiếp theo

- Đang thực hiện: không còn hạng mục mở của Phase 01. Phase 02 đã hoàn thành sau mốc này.
- Mẫu là hoạt hình có sẵn. Tài liệu ban đầu ghi từng thử API bằng dữ liệu mô phỏng trên Linux. Chưa chạy lại mô phỏng trong đợt Windows này. Không nhập khóa, không gọi OpenRouter, chưa xác minh GPT hoặc Veo thực tế.
- Chưa có storyboard ảnh độc lập, hồ sơ nhân vật và môi trường, kiểm tra liên tục tự động, lồng tiếng hoặc trộn âm. SRT hiện là tệp rời.
- Đề xuất tại cuối Phase 01 từng ưu tiên phiên bản dữ liệu, phục hồi localStorage bị lỗi hoặc hết dung lượng và phát hiện clip thiếu. Hiện JSON không chứa dữ liệu video. Cần sao lưu cả demo và output. Chưa kiểm tra ghép các clip khác thông số hoặc có âm thanh.






