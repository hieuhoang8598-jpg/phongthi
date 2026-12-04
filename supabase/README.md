# Supabase · Phòng làm bài (bản mới)

Dữ liệu chữ của web mới: học viên, lớp, đề, bài nộp, điểm. Audio, ghi âm, ảnh nằm ở Cloudflare R2. Web cũ (Google Sheet + Apps Script) chạy song song tới ngày chuyển.

## Các bảng

| Bảng | Thay cho (Sheet cũ) | Nội dung |
|---|---|---|
| `khoa_hoc` | — | Nhóm lửa, Thắp lửa, Bùng cháy |
| `lop` | LopHoc | Lớp, khóa, ngày bắt đầu / kết thúc |
| `thay` | MAT_KHAU_THAY | Gmail của thầy (đăng nhập bằng Google) |
| `hoc_sinh` | HocSinh | Mã, họ tên, lớp, khóa. **Không có PIN**: PIN do Supabase Auth giữ dạng băm |
| `de` | KhoDe + DeBai | Mọi loại đề; `noi_dung` là phần học viên được xem |
| `de_dap_an` | (nằm trong Data / Cache) | Đáp án, transcript, gợi ý chấm. Web **không** đọc được |
| `ky_nang_bo_tro` | KyNangBoTro | Nhãn kỹ năng để lọc đề |
| `bai_nop` | BaiNop | Bài nộp, điểm, nhận xét, câu trả lời |
| `ban_nhap` | BanNhapKN | Bản nháp bài kỹ năng |

## Ai được làm gì

| | Học viên | Thầy | Chưa đăng nhập |
|---|---|---|---|
| Hồ sơ học viên | Chỉ của mình | Xem, sửa tất cả | Không |
| Đề | Đề đang mở, đúng khóa, đúng lớp | Tất cả, bật / tắt | Không |
| Đáp án | Không | Không (xem qua máy chủ) | Không |
| Bài nộp | Xem bài của mình; chỉ đổi được "đã xem" | Xem, chấm tất cả | Không |
| Nộp bài | Qua máy chủ (chấm tự động ở đó) | — | Không |
| Bản nháp | Của mình | — | Không |

Quy tắc trên đã được chạy thử trên Postgres với học viên A, B, thầy và khách (04/12/2026).

## Cập nhật bảng

File trong `migrations/` chạy theo thứ tự tên. Không sửa file đã chạy; thay đổi mới = file mới.
Cách chạy (bước 2.1): Supabase → SQL Editor → dán nội dung file → Run. Sau này sẽ có GitHub Action tự chạy như Apps Script.
