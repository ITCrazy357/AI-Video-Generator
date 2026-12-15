# Hiệu năng giao diện

Wizard giữ DOM của biểu mẫu để đổi bước không làm mất dữ liệu. Monitor cập nhật theo SSE và polling sẵn có, nhóm công đoạn giữ trạng thái đóng mở khi có sự kiện. Storyboard giữ phân trang 12 thẻ và dùng ảnh xem trước từ module hiện tại. Thư viện ảnh dùng lazy loading. Portfolio chỉ nạp video mẫu khi người xem phát.

Kết quả Chrome được ghi tại `output/phase12/benchmarks/`. Đo FCP, LCP nếu trình duyệt trả dữ liệu, CLS, số phần tử, heap và byte mã hóa của tài nguyên đã báo trong thời gian lấy mẫu. Đo trong hồ sơ tạm trên cùng máy. Kết quả một lượt phản ánh chi phí phát triển cục bộ, cần nhiều lượt để kết luận chênh lệch hiệu năng. Số đo Docker và Local được báo riêng.

## Storyboard 500 shot

Bộ `tests/benchmark05.mjs` chạy trên mã trước sửa từ bản sao Git và mã hiện hành. Đầu vào tổng hợp có 500 shot trong 300 giây. So sánh một lượt tại mỗi mốc.

| Chỉ số | Trước | Sau |
| --- | ---: | ---: |
| Mở đến thẻ shot đầu tiên | 610 ms | 440 ms |
| Chỉnh một tên và đợi lưu | 775 ms | 733 ms |
| Heap sau GC | 4,66 MiB | 4,79 MiB |
| Xuất manifest | 678 ms | 529 ms |

Thời gian trên bao gồm Chrome và HTTP loopback. Kích thước manifest khoảng 4,4 MB ở hai mốc. Bài thử xuất, đọc và xác thực manifest thật. Đo tiến một frame trong hành trình Timeline gồm thời gian điều khiển qua Playwright và cập nhật timecode. Số này chưa đo thời gian giải mã hay INP.

Portfolio Docker với 512 MiB và 0,1 CPU đã hoàn thành 288 frame trong 69,909 giây trên một lượt, đồng thời kiểm `/ready`, cô lập Official và Demo, Range và SSE. Render public nằm ngoài lượt đo Phase 12.

## Chrome Local ở 1536 × 864

| Trang | FCP trước → sau | LCP trước → sau | CLS trước → sau | DOM trước → sau | Byte tài nguyên trước → sau |
| --- | ---: | ---: | ---: | ---: | ---: |
| Dashboard | 448 → 160 ms | 448 → 160 ms | 0,099 → 0,012 | 173 → 483 | 38.413 → 72.497 |
| Xưởng tự động | 120 → 56 ms | 120 → 56 ms | 0,001 → 0,004 | 230 → 528 | 58.091 → 87.807 |
| Timeline | 76 → 96 ms | 76 → 180 ms | 0,036 → 0,011 | 92 → 320 | 133.993 → 162.275 |

Số phần tử và tài nguyên tăng vì các trang có thêm điều hướng và thành phần tương tác. Sau khi giảm các lần tải media dưới vùng nhìn, lượt đo Dashboard chỉ ghi khoảng 72 KB tài nguyên, cải thiện so với lượt thử có tải trước khoảng 1,6 MB. Luồng Timeline có dữ liệu đo tiến một frame trong 37 ms ở lần xác nhận. Chưa có mẫu LCP ổn định cho Portfolio trong cửa sổ lấy mẫu tự động, chưa đo INP hoặc thời gian chuyển màn hình nhiều lượt.
