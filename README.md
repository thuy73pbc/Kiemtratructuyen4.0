# VTTKiemTraTrucTuyen.EDU pro (v4.0)

Nền tảng Giao bài tập & Thi trực tuyến chuẩn cấu trúc Bộ GD&ĐT (Quyết định 764/QĐ-BGDĐT), tích hợp **AI Chuyên gia Số hóa Dữ liệu Khảo thí**, **Cài điểm thủ công từng câu / từng phần**, **Đảo mã đề tự động** và **Tạo mã QR phòng thi**.

## Cấu trúc thư mục chuẩn GitHub & Cloudflare Worker

```text
├── public/
│   └── index.html       # Toàn bộ ứng dụng Frontend (chạy mượt cả offline lẫn online)
├── worker.js            # Cloudflare Worker phục vụ trang web + API /api/digitize
├── wrangler.toml        # Cấu hình triển khai Cloudflare Worker & Assets
├── package.json         # Khai báo dự án & lệnh wrangler
└── README.md            # Hướng dẫn triển khai
```

## Tính năng nổi bật

1. **AI Chuyên gia Số hóa Dữ liệu Khảo thí**:
   - Đọc đề thi từ file Word (`.docx`), PDF (`.pdf`), TXT hoặc văn bản dán trực tiếp bất kể bố cục.
   - Tự động nhận diện 3 dạng câu hỏi chuẩn Bộ GD&ĐT: Trắc nghiệm A/B/C/D, Đúng/Sai a/b/c/d, Trả lời ngắn / Điền khuyết (dù bắt đầu bằng `Câu 1.`, `Câu 1:`, `1/`, `Bài 1`...).
   - Tự động phát hiện đáp án đúng qua **in đậm**, **gạch chân**, **in nghiêng**, **bôi màu**, dấu sao (`*A.`) hoặc đối chiếu **bảng đáp án cuối đề**.
   - Xuất kết quả dạng bảng `[STT] | [Nội dung câu hỏi] | [Các phương án] | [Đáp án đúng]` hoặc tải file `.json` chuẩn.

2. **Cài điểm thủ công & Kiểm tra thang điểm thời gian thực**:
   - Nhập điểm riêng cho từng câu hỏi (`customPoints`), kèm nút **Áp cùng dạng** để đồng bộ nhanh mức điểm cho tất cả câu cùng loại.
   - Cài điểm riêng theo từng phần (Phần I, Phần II, Phần III) hoặc **Chia đều tổng điểm** theo thang điểm mục tiêu (10.0).
   - Tùy chọn cách chấm Phần II (Đúng/Sai): theo **Thang bậc Bộ GD&ĐT** (1 ý: 10%, 2 ý: 25%, 3 ý: 50%, 4 ý: 100%) hoặc **Chia đều 4 ý** (25%/ý).
   - Thanh kiểm tra tổng điểm thời gian thực cảnh báo ngay khi lệch so với thang điểm chuẩn.

## Hướng dẫn đẩy lên GitHub & Triển khai Cloudflare Worker

1. Đẩy toàn bộ các tệp trong gói này lên kho lưu trữ (Repository) GitHub của Thầy/Cô.
2. Đăng nhập **Cloudflare Dashboard** → chọn **Workers & Pages** → **Create** → **Import a repository** và chọn repository GitHub vừa tạo.
3. Cloudflare tự động nhận diện file `wrangler.toml` và triển khai ngay lập tức.
4. *(Tùy chọn)* Trong mục **Settings → Variables and Secrets** của Worker, thêm `GEMINI_API_KEY` hoặc `OPENAI_API_KEY` nếu muốn AI phân tích bằng mô hình đám mây (nếu không thêm, hệ thống vẫn chạy mượt 100% bằng bộ số hóa thông minh tích hợp sẵn).
