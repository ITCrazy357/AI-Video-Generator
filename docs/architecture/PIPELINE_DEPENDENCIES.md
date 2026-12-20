# Phụ thuộc công đoạn

```mermaid
flowchart LR
 B[Brief] --> I[Ý tưởng] --> S[Kịch bản] --> R[Duyệt kịch bản] --> A[Trích tài sản]
 A --> C[Nhân vật]
 A --> E[Bối cảnh]
 C --> T[Storyboard]
 E --> T
 T --> SH[Shot] --> P[Prompt] --> RF[Tham chiếu] --> V[Clip]
 V --> Q[QC] --> X[Xử lý lỗi] --> RC[Dựng thô] --> TL[Timeline]
 TL --> VO[Lời đọc] --> MX[Mix] --> SUB[Phụ đề] --> RND[MP4] --> F[Kiểm chứng] --> D[Bàn giao]
```

Đồ thị có 22 công đoạn, được sắp thứ tự topo và kiểm vòng. Với các đầu vào đã có, stage ghi rõ SKIPPED kèm tham chiếu khi công đoạn sau vẫn cần dữ liệu. Dashboard đọc output và mã băm của mỗi công đoạn. Dependency giữa các shot xuất phát từ storyboard.
